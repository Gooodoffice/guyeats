const mediaTypes: Readonly<Record<string, string>> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp",
  mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm",
  mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg", wav: "audio/wav",
  pdf: "application/pdf",
};

const supportedTypes = Object.values(mediaTypes);
export const chatMediaAccept = Object.keys(mediaTypes).map((extension) => "." + extension).join(",");
export const chatMediaLimit = 4 * 1024 * 1024;
export const chatMediaSizeError = "Choose a file that is 4 MB or smaller.";
export const chatMediaTypeError = "Choose a supported image, video, audio file, or PDF.";

export function chatMediaType(file: Pick<File, "name" | "type">) {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (Object.hasOwn(mediaTypes, extension)) return mediaTypes[extension];
  if (supportedTypes.includes(file.type)) return file.type;
}
