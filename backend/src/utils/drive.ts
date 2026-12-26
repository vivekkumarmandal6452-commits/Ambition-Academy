import crypto from 'crypto';
import { contentStore, DEFAULT_DRIVE_FOLDER_ID } from '../store/contentStore';

export const extractDriveFileId = (url: string): string | null => {
  if (!url) return null;
  const trimmed = url.trim();
  const patterns = [
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
    /drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/,
    /drive\.google\.com\/uc\?.*id=([a-zA-Z0-9_-]+)/,
    /docs\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
  ];
  for (const p of patterns) {
    const m = trimmed.match(p);
    if (m?.[1]) return m[1];
  }
  return null;
};

export const extractDriveFolderId = (url: string): string | null => {
  if (!url) return null;
  const m = url.match(/drive\.google\.com\/drive\/folders\/([a-zA-Z0-9_-]+)/);
  return m?.[1] || null;
};

export const toDrivePreviewUrl = (urlOrId: string): string => {
  const id = extractDriveFileId(urlOrId) || ( /^[a-zA-Z0-9_-]{18,}$/.test(urlOrId.trim()) ? urlOrId.trim() : null );
  if (!id) return urlOrId;
  return `https://drive.google.com/file/d/${id}/preview`;
};

export const toDriveViewUrl = (urlOrId: string): string => {
  const id = extractDriveFileId(urlOrId) || ( /^[a-zA-Z0-9_-]{18,}$/.test(urlOrId.trim()) ? urlOrId.trim() : null );
  if (!id) return urlOrId;
  return `https://drive.google.com/file/d/${id}/view?usp=sharing`;
};

export const getDriveAuthStatus = () => {
  const hasOAuth = Boolean(
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.GOOGLE_REFRESH_TOKEN
  );
  const hasServiceAccount = Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
  const settings = contentStore.getSettings();
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID || settings.google_drive_folder_id || DEFAULT_DRIVE_FOLDER_ID;
  return {
    configured: hasOAuth || hasServiceAccount,
    mode: hasOAuth ? 'oauth2' : hasServiceAccount ? 'service_account' : 'manual_link',
    folder_id: folderId,
    folder_url: `https://drive.google.com/drive/folders/${folderId}?usp=sharing`,
  };
};

const base64Url = (input: string | Buffer) =>
  Buffer.from(input).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

const getAccessToken = async (): Promise<string> => {
  // 1. OAuth2 Refresh Token flow (best for personal Google Drive folders)
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN) {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
        grant_type: 'refresh_token',
      }),
    });
    const data: any = await res.json();
    if (!res.ok || !data.access_token) {
      throw new Error(data.error_description || 'Failed to refresh Google OAuth token');
    }
    return data.access_token;
  }

  // 2. Service Account JWT flow (requires sharing folder with service account email)
  if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
    const creds = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
    const now = Math.floor(Date.now() / 1000);
    const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const payload = base64Url(JSON.stringify({
      iss: creds.client_email,
      scope: 'https://www.googleapis.com/auth/drive.file',
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    }));
    const signingInput = `${header}.${payload}`;
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(signingInput);
    const signature = base64Url(signer.sign(creds.private_key));
    const assertion = `${signingInput}.${signature}`;

    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
    });
    const data: any = await res.json();
    if (!res.ok || !data.access_token) {
      throw new Error(data.error_description || 'Failed to obtain service account Drive token');
    }
    return data.access_token;
  }

  throw new Error('Google Drive API credentials are not configured on the server.');
};

export const uploadBufferToDrive = async (params: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  folderId?: string;
}): Promise<{ fileId: string; previewUrl: string; viewUrl: string; name: string }> => {
  const status = getDriveAuthStatus();
  const folderId = params.folderId || status.folder_id;
  const accessToken = await getAccessToken();

  const metadata = {
    name: params.fileName,
    parents: [folderId],
    mimeType: params.mimeType,
  };

  // Use Google Drive Resumable Upload for reliable HD video uploads (handles large files cleanly)
  const initRes = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,webViewLink', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': params.mimeType,
      'X-Upload-Content-Length': String(params.buffer.length),
    },
    body: JSON.stringify(metadata),
  });

  const uploadUrl = initRes.headers.get('location');
  if (!initRes.ok || !uploadUrl) {
    const errText = await initRes.text().catch(() => '');
    throw new Error(`Failed to initiate Google Drive resumable upload: ${errText || initRes.statusText}`);
  }

  const uploadRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': params.mimeType,
      'Content-Length': String(params.buffer.length),
    },
    body: params.buffer,
  });

  const fileData: any = await uploadRes.json();
  if (!uploadRes.ok || !fileData.id) {
    throw new Error(fileData.error?.message || 'Google Drive upload failed');
  }

  // Make file viewable by anyone with the link so enrolled students can stream it inside the player
  await fetch(`https://www.googleapis.com/drive/v3/files/${fileData.id}/permissions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ role: 'reader', type: 'anyone' }),
  }).catch(() => {});

  return {
    fileId: fileData.id,
    name: fileData.name || params.fileName,
    previewUrl: `https://drive.google.com/file/d/${fileData.id}/preview`,
    viewUrl: fileData.webViewLink || `https://drive.google.com/file/d/${fileData.id}/view?usp=sharing`,
  };
};
