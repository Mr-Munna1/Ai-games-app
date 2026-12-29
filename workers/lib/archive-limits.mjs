// Shared by the validation and deployment workers. Keep in step with the upload form
// (src/components/game-upload-form.tsx) and migration 0015.
export const MAX_ARCHIVE_BYTES = 200 * 1024 * 1024;
export const MAX_FILES = 2000;
export const MAX_TOTAL_BYTES = 500 * 1024 * 1024;
export const MAX_FILE_BYTES = 150 * 1024 * 1024;
export const MAX_RATIO = 100;
