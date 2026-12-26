import { Request, Response } from 'express';
import { sendSuccess, sendError } from '../utils/response';
import {
  extractDriveFileId,
  extractDriveFolderId,
  getDriveAuthStatus,
  toDrivePreviewUrl,
  toDriveViewUrl,
  uploadBufferToDrive,
} from '../utils/drive';
import { classStore } from '../store/classStore';
import { contentStore } from '../store/contentStore';

// GET /api/drive/config (admin only)
export const getDriveConfig = async (_req: Request, res: Response) => {
  sendSuccess(res, getDriveAuthStatus());
};

// PUT /api/drive/config (admin only) — update default Drive folder URL/ID
export const updateDriveConfig = async (req: Request, res: Response) => {
  const { folder_url, folder_id } = req.body;
  const resolvedId = folder_id || extractDriveFolderId(folder_url || '') || '';
  if (!resolvedId) {
    sendError(res, 'Valid Google Drive folder URL or ID is required', 400);
    return;
  }
  const settings = contentStore.updateSettings({
    google_drive_folder_id: resolvedId,
    google_drive_folder_url: `https://drive.google.com/drive/folders/${resolvedId}?usp=sharing`,
  });
  sendSuccess(res, {
    ...getDriveAuthStatus(),
    folder_id: settings.google_drive_folder_id,
    folder_url: settings.google_drive_folder_url,
  }, 'Google Drive folder updated');
};

// POST /api/drive/upload-recording (admin only)
// Accepts JSON { fileName, mimeType, dataBase64, classId?, title?, subjectName?, batchName?, durationMinutes?, publishLecture? }
export const uploadRecording = async (req: Request, res: Response) => {
  try {
    const status = getDriveAuthStatus();
    if (!status.configured) {
      res.status(424).json({
        success: false,
        code: 'DRIVE_API_NOT_CONFIGURED',
        error: 'Google Drive API credentials are not configured yet on the server. Download the recording and upload it directly to your linked Drive folder, then paste the share link below.',
        folder_url: status.folder_url,
        folder_id: status.folder_id,
      });
      return;
    }

    const {
      fileName,
      mimeType = 'video/webm',
      dataBase64,
      classId,
      title,
      subjectName = 'Physics',
      batchName = 'All Batches',
      durationMinutes = 60,
      publishLecture = true,
    } = req.body;

    if (!dataBase64) {
      sendError(res, 'No recording data provided', 400);
      return;
    }

    const cleanBase64 = String(dataBase64).includes(',') ? String(dataBase64).split(',')[1] : String(dataBase64);
    const buffer = Buffer.from(cleanBase64, 'base64');
    const safeName = fileName || `Ambition-Live-${Date.now()}.webm`;

    const uploaded = await uploadBufferToDrive({
      fileName: safeName,
      mimeType,
      buffer,
      folderId: status.folder_id,
    });

    // Attach to live class if provided
    if (classId) {
      classStore.update(classId, {
        recording_url: uploaded.previewUrl,
        drive_file_id: uploaded.fileId,
        drive_view_url: uploaded.viewUrl,
        status: 'completed',
      });
    }

    // Automatically add to Recorded Lectures library
    let lecture = null;
    if (publishLecture) {
      lecture = contentStore.addLecture({
        title: title || safeName.replace(/\.[^/.]+$/, ''),
        video_url: uploaded.previewUrl,
        drive_file_id: uploaded.fileId,
        subject_name: subjectName,
        batch_name: batchName,
        duration_minutes: Number(durationMinutes) || 60,
        instructor_name: req.user?.name || 'Ambition Faculty',
        is_drive_recording: true,
        is_preview: true,
        description: `Recorded live class archived to Google Drive folder (${status.folder_id}).`,
      });
    }

    sendSuccess(res, {
      ...uploaded,
      folder_url: status.folder_url,
      lecture,
    }, 'Recording uploaded to Google Drive & published!', 201);
  } catch (err: any) {
    sendError(res, err?.message || 'Failed to upload recording to Google Drive', 500);
  }
};

// POST /api/drive/link-recording (admin only)
// Attaches any Google Drive share link to a live class and/or Recorded Lectures library
export const linkDriveRecording = async (req: Request, res: Response) => {
  try {
    const {
      drive_url,
      class_id,
      title,
      description,
      subject_name = 'Physics',
      batch_id,
      batch_name = 'All Batches',
      duration_minutes = 60,
      publish_lecture = true,
    } = req.body;

    if (!drive_url) {
      sendError(res, 'Google Drive link is required', 400);
      return;
    }

    const fileId = extractDriveFileId(drive_url);
    const previewUrl = toDrivePreviewUrl(drive_url);
    const viewUrl = toDriveViewUrl(drive_url);

    let updatedClass = null;
    if (class_id) {
      updatedClass = classStore.update(class_id, {
        recording_url: previewUrl,
        drive_file_id: fileId || undefined,
        drive_view_url: viewUrl,
        status: 'completed',
      });
    }

    let lecture = null;
    if (publish_lecture) {
      lecture = contentStore.addLecture({
        title: title || updatedClass?.title || 'Recorded Live Class',
        description: description || 'Recorded live class hosted on Google Drive.',
        batch_id: batch_id || updatedClass?.batch_id,
        batch_name: batch_name || updatedClass?.batch_name || 'All Batches',
        subject_name: subject_name || updatedClass?.subject_name || 'General',
        video_url: previewUrl,
        drive_file_id: fileId || undefined,
        duration_minutes: Number(duration_minutes) || updatedClass?.duration_minutes || 60,
        instructor_name: updatedClass?.instructor_name || req.user?.name || 'Ambition Faculty',
        is_drive_recording: Boolean(fileId),
        is_preview: true,
      });
    }

    sendSuccess(res, {
      file_id: fileId,
      preview_url: previewUrl,
      view_url: viewUrl,
      updated_class: updatedClass,
      lecture,
    }, 'Recording linked & published to students!', 201);
  } catch (err: any) {
    sendError(res, err?.message || 'Failed to link recording', 500);
  }
};
