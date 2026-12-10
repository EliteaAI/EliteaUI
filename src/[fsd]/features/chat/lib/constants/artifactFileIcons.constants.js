import FileCodeIcon from '@/assets/file-code.svg?react';
import FileIcon from '@/assets/file.svg?react';
import ImageIcon from '@/assets/image.svg?react';
import JsonIcon from '@/assets/json-icon.svg?react';
import PptxIcon from '@/assets/pptx-icon.svg?react';
import PythonIcon from '@/assets/python.svg?react';
import SqlIcon from '@/assets/sql-icon.svg?react';
import VideoIcon from '@/assets/video-icon.svg?react';

export const DEFAULT_ARTIFACT_FILE_ICON = FileIcon;

const iconFor = (icon, extensions) => Object.fromEntries(extensions.map(extension => [extension, icon]));

// Extension -> icon, from the icons the app already has; anything else gets the plain file icon
export const ARTIFACT_FILE_ICONS = {
  ...iconFor(PythonIcon, ['py', 'python']),
  ...iconFor(JsonIcon, ['json', 'jsonl', 'ndjson']),
  ...iconFor(SqlIcon, ['sql', 'psql', 'cql', 'hql']),
  ...iconFor(PptxIcon, ['pptx', 'ppt']),
  ...iconFor(ImageIcon, [
    'png',
    'jpg',
    'jpeg',
    'gif',
    'webp',
    'bmp',
    'svg',
    'ico',
    'apng',
    'avif',
    'tif',
    'tiff',
  ]),
  ...iconFor(VideoIcon, ['mp4', 'mov', 'avi', 'mkv', 'webm']),
  ...iconFor(FileCodeIcon, [
    'html',
    'htm',
    'css',
    'scss',
    'sass',
    'less',
    'js',
    'jsx',
    'ts',
    'tsx',
    'java',
    'kt',
    'c',
    'cc',
    'cpp',
    'cs',
    'go',
    'rs',
    'php',
    'rb',
    'sh',
    'bash',
    'xml',
    'yaml',
    'yml',
    'toml',
  ]),
};
