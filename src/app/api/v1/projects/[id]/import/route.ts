import { NextRequest, NextResponse } from 'next/server';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { verifySameOriginRequest } from '@/lib/classroom/security';
import { validateAndSanitizePath } from '@/lib/execution/path-sanitizer';
import { projectDb } from '@/lib/project/db';
import { unzipSync, strFromU8 } from 'fflate';

export const runtime = 'nodejs';

const MAX_ZIP_FILES = 200;
const MAX_SINGLE_FILE_BYTES = 2 * 1024 * 1024;
const MAX_TOTAL_UNCOMPRESSED_BYTES = 25 * 1024 * 1024;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }

    const user = await ClassroomAuth.authenticateRequest(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });
    }

    const { id } = await params;
    const project = await projectDb.getProject(id);

    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    if (project.ownerId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Get formData
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    
    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }
    
    if (file.size > 5 * 1024 * 1024) { // 5MB limit
      return NextResponse.json({ error: 'File too large' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const zipData = new Uint8Array(arrayBuffer);
    
    let unzipped: Record<string, Uint8Array>;
    try {
       unzipped = unzipSync(zipData);
    } catch(e) {
       return NextResponse.json({ error: 'Invalid ZIP file' }, { status: 400 });
    }

    const filesToCreate: Array<any> = [];
    let totalUncompressedBytes = 0;

    for (const [filename, dataObj] of Object.entries(unzipped)) {
      const data = dataObj as Uint8Array;
      // Skip directories or hidden files
      if (data.length === 0 && filename.endsWith('/')) continue;
      if (filename.includes('__MACOSX') || filename.includes('.DS_Store')) continue;
      if (filename.startsWith('.') || filename.includes('/.')) continue;

      if (filesToCreate.length >= MAX_ZIP_FILES) {
        return NextResponse.json({ error: `ZIP contains too many files (max ${MAX_ZIP_FILES})` }, { status: 400 });
      }
      if (data.byteLength > MAX_SINGLE_FILE_BYTES) {
        return NextResponse.json({ error: `ZIP entry "${filename}" exceeds 2 MB limit` }, { status: 400 });
      }
      totalUncompressedBytes += data.byteLength;
      if (totalUncompressedBytes > MAX_TOTAL_UNCOMPRESSED_BYTES) {
        return NextResponse.json({ error: 'ZIP uncompressed size exceeds 25 MB limit' }, { status: 400 });
      }

      const pathCheck = validateAndSanitizePath(filename);
      if (!pathCheck.valid || !pathCheck.sanitizedPath) {
        return NextResponse.json(
          { error: `Invalid ZIP entry path "${filename}": ${pathCheck.error || 'path traversal rejected'}` },
          { status: 400 }
        );
      }

      const content = strFromU8(data);
      const cleanRel = pathCheck.sanitizedPath.replace(/^\/+/, '');
      const path = '/' + cleanRel;

      filesToCreate.push({
        id: `f_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        projectId: id,
        name: cleanRel.split('/').pop() || cleanRel,
        path,
        content,
        isFolder: false,
      });
    }

    // Save all to database (this overrides existing files with the same path, or just adds them)
    // Actually, to be safe, let's delete existing project files and insert the new ones.
    const existingFiles = await projectDb.listFilesForProject(id);
    
    for (const ef of existingFiles) {
      await projectDb.deleteFile(ef.id);
    }

    const newFiles: any[] = [];
    for (const nf of filesToCreate) {
      const created = await projectDb.createFile(nf);
      newFiles.push(created);
    }

    return NextResponse.json({ success: true, files: newFiles });
  } catch (error: any) {
    console.error('Project import error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
