import dingbatsFont from "pdfjs-dist/standard_fonts/FoxitDingbats.pfb?url";
import symbolFont from "pdfjs-dist/standard_fonts/FoxitSymbol.pfb?url";
import jbig2Wasm from "pdfjs-dist/wasm/jbig2.wasm?url";
import openjpegWasm from "pdfjs-dist/wasm/openjpeg.wasm?url";

const BUNDLED: Readonly<Record<string, string>> = {
	"jbig2.wasm": jbig2Wasm,
	"openjpeg.wasm": openjpegWasm,
	"FoxitDingbats.pfb": dingbatsFont,
	"FoxitSymbol.pfb": symbolFont,
};

// pdf.js asks for a decoder or font by file name under one folder URL, but Vite gives each file its own hashed URL, so pdf.js gets this factory, which maps the names.
export class BundledBinaryData {
	async fetch({ filename }: { filename: string }): Promise<Uint8Array> {
		const url = BUNDLED[filename];
		if (!url)
			throw new Error(`pdf.js asked for data that is not bundled: ${filename}`);
		const response = await fetch(url);
		if (!response.ok) {
			throw new Error(`pdf.js data ${filename} answered ${response.status}`);
		}
		return new Uint8Array(await response.arrayBuffer());
	}
}
