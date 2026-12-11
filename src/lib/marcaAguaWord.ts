// CF2 (specs/CIERRE_PROCESO.md): marca de agua del documento final en Word. Una imagen con el texto en diagonal, flotante
// y detrás del texto, en el encabezado de cada sección: Word la repite en cada página. Solo servidor.
import sharp from "sharp";
import {
  Header,
  HorizontalPositionAlign,
  HorizontalPositionRelativeFrom,
  ImageRun,
  Paragraph,
  TextWrappingType,
  VerticalPositionAlign,
  VerticalPositionRelativeFrom,
} from "docx";
import { SUBTEXTO_MARCA_AGUA, TEXTO_MARCA_AGUA } from "@/lib/impresionFinal";

let cache: Buffer | null = null;

async function imagenMarcaAgua(): Promise<Buffer> {
  if (cache) return cache;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="1400" viewBox="0 0 1400 1400">
    <g transform="rotate(-45 700 700)" font-family="Arial, Helvetica, sans-serif" font-weight="700" text-anchor="middle" fill="#000000" fill-opacity="0.13">
      <text x="700" y="690" font-size="118">${TEXTO_MARCA_AGUA}</text>
      <text x="700" y="800" font-size="56">${SUBTEXTO_MARCA_AGUA}</text>
    </g>
  </svg>`;
  cache = await sharp(Buffer.from(svg)).png().toBuffer();
  return cache;
}

/** Encabezado con la marca de agua (uno nuevo por sección). */
export async function encabezadoMarcaAgua(): Promise<Header> {
  const data = await imagenMarcaAgua();
  return new Header({
    children: [
      new Paragraph({
        children: [
          new ImageRun({
            type: "png",
            data,
            transformation: { width: 560, height: 560 },
            floating: {
              horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, align: HorizontalPositionAlign.CENTER },
              verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, align: VerticalPositionAlign.CENTER },
              behindDocument: true,
              wrap: { type: TextWrappingType.NONE },
            },
          }),
        ],
      }),
    ],
  });
}
