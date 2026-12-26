export const DRIVE_FOLDER_ID = '1Akh9KQk__3RSzBIGB8zL9u5P2bOBM43I';
export const DRIVE_FOLDER_URL = `https://drive.google.com/drive/folders/${DRIVE_FOLDER_ID}?usp=sharing`;

export const extractDriveFileId = (url?: string): string | null => {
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

export const isDirectVideoFile = (url?: string): boolean => {
  if (!url) return false;
  return /\.(mp4|webm|ogg|m3u8)(\?.*)?$/i.test(url.trim()) || url.startsWith('blob:');
};

export const isJitsiUrl = (url?: string): boolean => {
  if (!url) return false;
  return url.includes('meet.jit.si/') || url.includes('8x8.vc/');
};

export const isDriveUrl = (url?: string): boolean => {
  if (!url) return false;
  return Boolean(extractDriveFileId(url));
};

export const isDriveFolderUrl = (url?: string): boolean => {
  if (!url) return false;
  return /drive\.google\.com\/drive\/folders\//i.test(url.trim());
};

export const isExternalMeetingUrl = (url?: string): boolean => {
  if (!url) return false;
  const lower = url.toLowerCase();
  return (
    lower.includes('meet.google.com') ||
    lower.includes('zoom.us') ||
    lower.includes('teams.microsoft.com') ||
    lower.includes('webex.com')
  );
};

export const canEmbedInIframe = (url?: string): boolean => {
  if (!url) return false;
  if (isExternalMeetingUrl(url)) return false;
  if (isDriveFolderUrl(url)) return false;
  return true;
};

export const getExternalOpenUrl = (url?: string): string => {
  if (!url) return '';
  const trimmed = url.trim();
  const driveId = extractDriveFileId(trimmed);
  if (driveId) return `https://drive.google.com/file/d/${driveId}/view?usp=sharing`;
  return trimmed;
};

export const getJitsiEmbedUrl = (roomOrUrl: string, displayName: string, isModerator = false): string => {
  let cleanRoom = roomOrUrl.trim();
  if (cleanRoom.includes('meet.jit.si/')) {
    cleanRoom = cleanRoom.split('meet.jit.si/')[1].split(/[?#]/)[0];
  } else {
    cleanRoom = cleanRoom.replace(/[^a-zA-Z0-9_-]/g, '-');
  }
  const encodedName = encodeURIComponent(displayName || 'Ambition User');
  const configParams = [
    'config.prejoinPageEnabled=false',
    'config.startWithAudioMuted=' + (isModerator ? 'false' : 'true'),
    'config.startWithVideoMuted=' + (isModerator ? 'false' : 'true'),
    'config.disableDeepLinking=true',
    'config.enableWelcomePage=false',
    'config.resolution=1080',
    'interfaceConfig.SHOW_JITSI_WATERMARK=false',
    'interfaceConfig.SHOW_WATERMARK_FOR_GUESTS=false',
    `userInfo.displayName="${encodedName}"`,
  ].join('&');
  return `https://meet.jit.si/${cleanRoom}#${configParams}`;
};

export const getEmbedVideoUrl = (url?: string, options?: { displayName?: string; isModerator?: boolean; autoplay?: boolean }): string => {
  if (!url) return '';
  const trimmed = url.trim();

  // Google Drive -> embeddable preview player
  const driveId = extractDriveFileId(trimmed);
  if (driveId) {
    return `https://drive.google.com/file/d/${driveId}/preview`;
  }

  // Jitsi Meet room
  if (isJitsiUrl(trimmed)) {
    return getJitsiEmbedUrl(trimmed, options?.displayName || 'Student', Boolean(options?.isModerator));
  }

  // YouTube
  if (trimmed.includes('youtube.com/embed/')) return trimmed;
  const watchMatch = trimmed.match(/youtube\.com\/watch\?v=([a-zA-Z0-9_-]+)/);
  if (watchMatch?.[1]) {
    return `https://www.youtube.com/embed/${watchMatch[1]}?rel=0${options?.autoplay ? '&autoplay=1' : ''}`;
  }
  const liveMatch = trimmed.match(/youtube\.com\/live\/([a-zA-Z0-9_-]+)/);
  if (liveMatch?.[1]) {
    return `https://www.youtube.com/embed/${liveMatch[1]}?rel=0${options?.autoplay ? '&autoplay=1' : ''}`;
  }
  const shortMatch = trimmed.match(/youtu\.be\/([a-zA-Z0-9_-]+)/);
  if (shortMatch?.[1]) {
    return `https://www.youtube.com/embed/${shortMatch[1]}?rel=0${options?.autoplay ? '&autoplay=1' : ''}`;
  }

  return trimmed;
};

export const detectPlatformFromUrl = (url?: string): 'jitsi' | 'youtube' | 'gdrive' | 'zoom' | 'gmeet' | 'other' => {
  if (!url) return 'jitsi';
  const lower = url.toLowerCase();
  if (lower.includes('meet.jit.si') || lower.includes('8x8.vc')) return 'jitsi';
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
  if (lower.includes('drive.google.com')) return 'gdrive';
  if (lower.includes('zoom.us')) return 'zoom';
  if (lower.includes('meet.google.com')) return 'gmeet';
  return 'other';
};
