import assert from 'node:assert';
import { NextRequest } from 'next/server';
import { classroomDb } from '../src/lib/classroom/db';
import { POST as classroomPost } from '../src/app/api/v1/classroom/route';

async function run() {
  const db = await (classroomDb as any).getDb();
  assert(db, 'Database handle must be available for preservation test');

  const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const teacherId = `usr_preserve_t_${suffix}`;
  const teacherEmail = `prof.preserve.${suffix}@example.edu`;
  const cortexId = `PROF_${suffix.toUpperCase()}`;
  const passwordHash = 'salt123:hash456';
  const classroomId = `CLS_PRESERVE_${suffix.toUpperCase()}`;
  const joinCode = `PRV${suffix.slice(-5).toUpperCase()}`;

  try {
    // 1. Seed a real teacher account with password_hash + classroom + teacher membership
    await classroomDb.createUser({
      id: teacherId,
      name: 'Shivam Teacher',
      email: teacherEmail,
      cortex_id: cortexId,
      password_hash: passwordHash,
      role: 'teacher',
      status: 'active',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    } as any);

    await classroomDb.createClassroom({
      id: classroomId,
      name: 'Systems Preservation Test Class',
      subject: 'Computer Science',
      description: 'Regression test classroom',
      coursecode: 'CS-999',
      academicYear: '2026-2027',
      section: '01',
      teacherId,
      teacherName: 'Shivam Teacher',
      joincode: joinCode,
      joinEnabled: true,
      status: 'active',
      settings: {},
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    await classroomDb.addMember({
      id: `mem_${classroomId}_${teacherId}`,
      classroomId,
      userId: teacherId,
      userName: 'Shivam Teacher',
      userEmail: teacherEmail,
      role: 'teacher',
      status: 'active',
      joinedAt: Date.now(),
      lastActiveAt: Date.now(),
      isOnline: true,
    });

    // 2. Direct createUser collision by ID with synthetic student payload must NOT overwrite or clear password_hash
    await classroomDb.createUser({
      id: teacherId,
      name: 'shivam',
      email: 'shivam@student.cortex.edu',
      role: 'student',
      status: 'active',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    const afterCreateCollision = await classroomDb.getUser(teacherId);
    assert(afterCreateCollision, 'Teacher row must still exist after createUser collision');
    assert.strictEqual(afterCreateCollision.email, teacherEmail, 'Real teacher email must not be overwritten');
    assert.strictEqual(afterCreateCollision.role, 'teacher', 'Teacher role must not be downgraded');
    assert.strictEqual(afterCreateCollision.cortex_id, cortexId, 'Cortex ID must be preserved');
    assert.strictEqual(afterCreateCollision.password_hash, passwordHash, 'Password hash must be preserved');

    // 3. Direct addMember collision with student role and synthetic email must preserve teacher role & real email
    await classroomDb.addMember({
      id: `mem_${teacherId}_${classroomId}`,
      classroomId,
      userId: teacherId,
      userName: 'shivam',
      userEmail: 'shivam@student.cortex.edu',
      role: 'student',
      status: 'active',
      joinedAt: Date.now(),
      lastActiveAt: Date.now(),
      isOnline: true,
    });

    const memberAfterCollision = await classroomDb.getMember(classroomId, teacherId);
    assert(memberAfterCollision, 'Teacher membership must still exist');
    assert.strictEqual(memberAfterCollision.role, 'teacher', 'Classroom membership role must stay teacher');
    const rawMemberAfterCollision = await db
      .prepare('SELECT user_email, role FROM classroom_members WHERE classroom_id = ? AND user_id = ?')
      .get(classroomId, teacherId);
    assert.strictEqual(rawMemberAfterCollision.user_email, teacherEmail, 'Raw classroom_members.user_email must stay real email');

    // 4. POST /api/v1/classroom action=join with existingId must preserve teacher user, teacher membership, and admin role
    const req = new NextRequest('http://localhost:3000/api/v1/classroom', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'join',
        roomId: classroomId,
        name: 'shivam',
        existingId: teacherId,
        role: 'user',
      }),
    });

    const res = await classroomPost(req);
    assert.strictEqual(res.status, 200, 'Room join HTTP status should be 200');
    const json = (await res.json()) as any;
    assert.strictEqual(json.role, 'admin', 'DB classroom teacher joining room must retain admin room role');

    const afterRouteUser = await classroomDb.getUser(teacherId);
    assert(afterRouteUser, 'Teacher user must still exist after route join');
    assert.strictEqual(afterRouteUser.email, teacherEmail, 'Route join must not overwrite user email');
    assert.strictEqual(afterRouteUser.role, 'teacher', 'Route join must not downgrade user role');
    assert.strictEqual(afterRouteUser.password_hash, passwordHash, 'Route join must not wipe password hash');

    const afterRouteMember = await classroomDb.getMember(classroomId, teacherId);
    assert(afterRouteMember, 'Teacher membership must still exist after route join');
    assert.strictEqual(afterRouteMember.role, 'teacher', 'Route join must not downgrade membership role');
    const rawRouteMember = await db
      .prepare('SELECT user_email, role FROM classroom_members WHERE classroom_id = ? AND user_id = ?')
      .get(classroomId, teacherId);
    assert.strictEqual(rawRouteMember.user_email, teacherEmail, 'Raw classroom_members.user_email must remain real email after route join');

    // 5. Stale is_online=1 flags older than 2 minutes must report isOnline=false
    const staleStudentId = `usr_stale_${suffix}`;
    const staleTs = Date.now() - 10 * 60 * 1000;
    await classroomDb.addMember({
      id: `mem_${classroomId}_${staleStudentId}`,
      classroomId,
      userId: staleStudentId,
      userName: 'Stale Student',
      userEmail: `stale.${suffix}@student.cortex.edu`,
      role: 'student',
      status: 'active',
      joinedAt: staleTs,
      lastActiveAt: staleTs,
      isOnline: true,
    });
    const staleMember = await classroomDb.getMember(classroomId, staleStudentId);
    assert(staleMember, 'Stale student membership must exist');
    assert.strictEqual(staleMember.isOnline, false, 'Member with stale lastActiveAt (>2m) must not report false Online now');

    console.log('TEACHER_ACCOUNT_PRESERVATION_PASS');
  } finally {
    await db.prepare('DELETE FROM classroom_members WHERE classroom_id = ?').run(classroomId);
    await db.prepare('DELETE FROM classrooms WHERE id = ?').run(classroomId);
    await db.prepare('DELETE FROM users WHERE id = ?').run(teacherId);
  }
}

run().catch((err) => {
  console.error('TEACHER_ACCOUNT_PRESERVATION_FAIL:', err);
  process.exit(1);
});
