-- Migration 0013: Add attachments_json to announcements for images, PDFs, and links
ALTER TABLE announcements ADD COLUMN attachments_json TEXT NOT NULL DEFAULT '[]';
