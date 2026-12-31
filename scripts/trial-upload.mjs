#!/usr/bin/env node
/**
 * Uploads the trial installer to the website's PRIVATE Vercel Blob store (multipart, for large files).
 * The website mails visitors a link to /api/trial/download, which hands out a 15-minute URL to it.
 *
 *   node --env-file=.env.local scripts/trial-upload.mjs ~/Desktop/DecapPlayer-Free-Setup-1.2.exe
 *
 * Needs TRIAL_BLOB_READ_WRITE_TOKEN; optional TRIAL_BLOB_PATHNAME (default DecapPlayer-Free-Setup-1.2.exe, in the root).
 * A new version overwrites the old one at the same path, so the links already mailed keep working.
 */
import { createReadStream, statSync } from "node:fs";
import { resolve } from "node:path";
import { put } from "@vercel/blob";

const file = process.argv[2];
const token = process.env.TRIAL_BLOB_READ_WRITE_TOKEN;
const pathname = process.env.TRIAL_BLOB_PATHNAME || "DecapPlayer-Free-Setup-1.2.exe";

if (!file) {
  console.error("Usage: node --env-file=.env.local scripts/trial-upload.mjs <path-to-installer.exe>");
  process.exit(1);
}
if (!token) {
  console.error("TRIAL_BLOB_READ_WRITE_TOKEN is not set.");
  process.exit(1);
}

const path = resolve(file);
const size = statSync(path).size;
console.log(`Uploading ${path} (${(size / 1024 / 1024).toFixed(0)} MB) to ${pathname} …`);

let last = -1;
const blob = await put(pathname, createReadStream(path), {
  access: "private",
  token,
  multipart: true,
  addRandomSuffix: false,
  allowOverwrite: true,
  contentType: "application/vnd.microsoft.portable-executable",
  onUploadProgress: ({ percentage }) => {
    const step = Math.floor(percentage / 10) * 10;
    if (step !== last) {
      last = step;
      console.log(`  ${step}%`);
    }
  },
});
console.log(`Done: ${blob.pathname}`);
