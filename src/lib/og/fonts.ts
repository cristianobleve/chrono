import { readFile } from "node:fs/promises";
import path from "node:path";

export interface SatoriFontDescriptor {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 500 | 600;
  style: "normal";
}

let cachedFontsPromise: Promise<SatoriFontDescriptor[]> | null = null;

function toArrayBuffer(buf: Buffer): ArrayBuffer {
  const copy = new Uint8Array(buf.byteLength);
  copy.set(buf);
  return copy.buffer;
}

async function readOgFontsFromDisk(): Promise<SatoriFontDescriptor[]> {
  const [regularBuf, mediumBuf, semiBoldBuf, monoBuf] = await Promise.all([
    readFile(path.join(process.cwd(), "src", "lib", "og", "fonts", "Geist-Regular.ttf")),
    readFile(path.join(process.cwd(), "src", "lib", "og", "fonts", "Geist-Medium.ttf")),
    readFile(path.join(process.cwd(), "src", "lib", "og", "fonts", "Geist-SemiBold.ttf")),
    readFile(path.join(process.cwd(), "src", "lib", "og", "fonts", "GeistMono-Medium.ttf")),
  ]);

  return [
    {
      name: "Geist",
      data: toArrayBuffer(regularBuf),
      weight: 400,
      style: "normal",
    },
    {
      name: "Geist",
      data: toArrayBuffer(mediumBuf),
      weight: 500,
      style: "normal",
    },
    {
      name: "Geist",
      data: toArrayBuffer(semiBoldBuf),
      weight: 600,
      style: "normal",
    },
    {
      name: "GeistMono",
      data: toArrayBuffer(monoBuf),
      weight: 500,
      style: "normal",
    },
  ];
}

export async function getOgFonts(): Promise<SatoriFontDescriptor[]> {
  if (!cachedFontsPromise) {
    cachedFontsPromise = readOgFontsFromDisk().catch(() => {
      cachedFontsPromise = null;
      return [];
    });
  }
  return cachedFontsPromise;
}
