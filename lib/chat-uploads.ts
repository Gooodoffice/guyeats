import { Buffer } from "node:buffer";
import { chatMediaLimit, chatMediaSizeError, chatMediaType, chatMediaTypeError } from "./chat-media";

export class UploadError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

export type ChatUpload = { name: string; type: string; bytes: Buffer };

export async function readChatUpload(request: Request, contentType: string) {
  const limit = chatMediaLimit + 32 * 1024;
  if (Number(request.headers.get("content-length")) > limit) throw new UploadError(chatMediaSizeError, 413);
  const reader = request.body?.getReader();
  if (!reader) throw new UploadError("Attach a file to this message.");
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new UploadError(chatMediaSizeError, 413);
    }
    chunks.push(value);
  }
  let form: FormData;
  try {
    form = await new Response(Buffer.concat(chunks), { headers: { "Content-Type": contentType } }).formData();
  } catch {
    throw new UploadError("Could not read the attachment. Choose the file again.");
  }
  const [file, ...extra] = form.getAll("attachment");
  if (!file || typeof file === "string" || extra.length) {
    throw new UploadError("Attach one file per message.");
  }
  return { data: { id: form.get("id"), message: form.get("message") }, file };
}

function matchesSignature(type: string, bytes: Buffer) {
  const first = bytes.subarray(0, 12).toString("latin1");
  switch (type) {
    case "image/jpeg": return first.startsWith("\xff\xd8\xff");
    case "image/png": return first.startsWith("\x89PNG\r\n\x1a\n");
    case "image/gif": return /^GIF8[79]a/.test(first);
    case "image/webp": return /^RIFF[\s\S]{4}WEBP/.test(first);
    case "video/mp4":
    case "video/quicktime":
    case "audio/mp4": return first.slice(4, 8) === "ftyp" || (type === "video/quicktime" && first.slice(4, 8) === "moov");
    case "video/webm": return first.startsWith("\x1a\x45\xdf\xa3");
    case "audio/mpeg": return first.startsWith("ID3") || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
    case "audio/ogg": return first.startsWith("OggS");
    case "audio/wav": return /^RIFF[\s\S]{4}WAVE/.test(first);
    case "application/pdf": return first.startsWith("%PDF-");
    default: return false;
  }
}

export async function validateChatUpload(file?: File): Promise<ChatUpload | undefined> {
  if (!file) return;
  if (!file.size) throw new UploadError("The attachment is empty.");
  if (file.size > chatMediaLimit) throw new UploadError(chatMediaSizeError, 413);
  const type = chatMediaType(file);
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!type || !matchesSignature(type, bytes)) throw new UploadError(chatMediaTypeError, 415);
  const name = file.name.split(/[\\/]/).pop()?.replace(/[\x00-\x1f\x7f]/g, "").trim().slice(0, 180) || "attachment";
  return { name, type, bytes };
}

export function chatFileResponse(request: Request, name: string, type: string, data: Buffer<ArrayBuffer>) {
  const disposition = type === "application/pdf" ? "attachment" : "inline";
  const filename = encodeURIComponent(name.toWellFormed()).replace(/[!'()*]/g, (character) =>
    "%" + character.charCodeAt(0).toString(16));
  const headers = new Headers({
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "Content-Disposition": `${disposition}; filename*=UTF-8''${filename}`,
    "Content-Type": type,
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
  });
  const range = request.headers.get("range");
  if (!range) {
    headers.set("Content-Length", String(data.length));
    return new Response(data, { headers });
  }
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  const start = match?.[1] ? Number(match[1]) : Math.max(0, data.length - Number(match?.[2] ?? 0));
  const end = match?.[1] && match[2] ? Math.min(Number(match[2]), data.length - 1) : data.length - 1;
  if (!match || start > end || start >= data.length) {
    headers.set("Content-Range", `bytes */${data.length}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Length", String(end - start + 1));
  headers.set("Content-Range", `bytes ${start}-${end}/${data.length}`);
  return new Response(data.subarray(start, end + 1), { status: 206, headers });
}
