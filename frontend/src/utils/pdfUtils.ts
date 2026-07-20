import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'

/** Helper to convert Uint8Array to Blob (TS6 workaround) */
export function toBlob(bytes: Uint8Array, type: string): Blob {
  return new Blob([bytes as unknown as BlobPart], { type })
}

/** Hash raw binary content (Uint8Array) via SHA-256 */
export async function hashBytes(bytes: Uint8Array): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', bytes as unknown as ArrayBuffer)
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('')
}

/** Hash text string via SHA-256 */
export async function hashText(text: string): Promise<string> {
  return hashBytes(new TextEncoder().encode(text))
}

export interface SignedPdfMeta {
  signatureB64: string
  signatureHex: string
  signer: string
  keyType: 'legitimate' | 'recovered'
  n: number
  e: number
  keyBits: number
  signedAt: string
  contentHash: string
}

/**
 * Append a signature page to an existing PDF.
 * Takes the original PDF bytes, adds a final page with the digital signature block,
 * and returns the modified PDF as a Blob.
 */
export async function appendSignaturePage(
  originalPdfBytes: Uint8Array,
  meta: SignedPdfMeta,
): Promise<Blob> {
  const pdfDoc = await PDFDocument.load(originalPdfBytes, { ignoreEncryption: true })
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const courier = await pdfDoc.embedFont(StandardFonts.Courier)

  // Add a new signature page at the end
  const page = pdfDoc.addPage([595.28, 841.89]) // A4
  const { width, height } = page.getSize()
  const isForged = meta.keyType === 'recovered'

  // Header bar
  page.drawRectangle({
    x: 0, y: height - 80, width, height: 80,
    color: isForged ? rgb(0.55, 0, 0) : rgb(0.06, 0.13, 0.27),
  })

  page.drawText('DIGITAL SIGNATURE CERTIFICATE', {
    x: 50, y: height - 35,
    size: 16, font: helveticaBold,
    color: rgb(1, 1, 1),
  })
  page.drawText('Danantara Indonesia - e-Sign Platform', {
    x: 50, y: height - 55,
    size: 10, font: helvetica,
    color: rgb(0.7, 0.8, 1),
  })
  page.drawText(isForged ? '[!] SIGNED WITH RECOVERED KEY (DEMO)' : 'Electronically Signed Document', {
    x: 50, y: height - 72,
    size: 9, font: helvetica,
    color: isForged ? rgb(1, 0.6, 0.6) : rgb(0.6, 0.75, 1),
  })

  let y = height - 110

  // Signer info
  page.drawText('Signer Information', {
    x: 50, y, size: 12, font: helveticaBold, color: rgb(0.1, 0.1, 0.3),
  })
  y -= 22

  const infoLines = [
    `Name       : ${meta.signer}`,
    `Key Type   : ${meta.keyType === 'recovered' ? 'RECOVERED PRIVATE KEY (attacker)' : 'Legitimate (registered owner)'}`,
    `Signed At  : ${meta.signedAt}`,
    `Algorithm  : RSA (${meta.keyBits}-bit DEMO KEY)`,
    `Public N   : ${meta.n}`,
    `Public e   : ${meta.e}`,
  ]
  for (const line of infoLines) {
    page.drawText(line, { x: 50, y, size: 10, font: courier, color: rgb(0.2, 0.2, 0.2) })
    y -= 16
  }

  y -= 20

  // Content hash
  page.drawText('Document Content Hash (SHA-256)', {
    x: 50, y, size: 12, font: helveticaBold, color: rgb(0.1, 0.1, 0.3),
  })
  y -= 20
  page.drawText(meta.contentHash, {
    x: 50, y, size: 8, font: courier, color: rgb(0.3, 0.3, 0.3),
  })

  y -= 30

  // Signature
  page.drawText('Digital Signature (Hex)', {
    x: 50, y, size: 12, font: helveticaBold, color: rgb(0.1, 0.1, 0.3),
  })
  y -= 20
  // wrap signature hex
  const hexChunks = meta.signatureHex.match(/.{1,80}/g) || [meta.signatureHex]
  for (const chunk of hexChunks) {
    page.drawText(chunk, { x: 50, y, size: 8, font: courier, color: rgb(0.2, 0.2, 0.2) })
    y -= 14
  }

  y -= 10
  page.drawText(`Signature (Base64): ${meta.signatureB64}`, {
    x: 50, y, size: 8, font: courier, color: rgb(0.3, 0.3, 0.3),
  })

  y -= 40

  // Verification box
  page.drawRectangle({
    x: 40, y: y - 60, width: width - 80, height: 60,
    borderColor: isForged ? rgb(0.7, 0, 0) : rgb(0.1, 0.4, 0.9),
    borderWidth: 1,
    color: rgb(0.97, 0.97, 1),
  })
  page.drawText('To verify this signature:', {
    x: 55, y: y - 18, size: 10, font: helveticaBold,
    color: isForged ? rgb(0.6, 0, 0) : rgb(0.1, 0.2, 0.5),
  })
  page.drawText('1. Compute SHA-256 of all pages except this signature page', {
    x: 55, y: y - 33, size: 9, font: helvetica, color: rgb(0.3, 0.3, 0.3),
  })
  page.drawText(`2. Verify: signature^${meta.e} mod ${meta.n} == SHA-256(doc) mod ${meta.n}`, {
    x: 55, y: y - 47, size: 9, font: courier, color: rgb(0.3, 0.3, 0.3),
  })

  y -= 80

  // Footer disclaimer
  page.drawText(
    '[!] EDUCATIONAL DEMO - 32-bit RSA key. Production: 2048-4096 bit. PQC migration: Dilithium / FALCON / SPHINCS+',
    { x: 50, y: 30, size: 7, font: helvetica, color: rgb(0.5, 0.5, 0.5) },
  )

  const modifiedPdfBytes = await pdfDoc.save()
  return toBlob(modifiedPdfBytes, 'application/pdf')
}
