import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

export interface ThermalTicketData {
  orderNumbers: string[];
  table: string;
  date: string;
  customer: string;
  items: { name: string; quantity: number; amount: string }[];
  total: string;
  paymentMethod: string;
}

// pdfmake 0.3 does not ship TypeScript declarations.
interface PdfMake {
  addFonts(fonts: Record<string, Record<string, string>>): void;
  createPdf(definition: object): { getBuffer(): Promise<Buffer> };
}

const require = createRequire(import.meta.url);
const pdfmake = require('pdfmake') as PdfMake;
const fontDirectory = join(
  dirname(require.resolve('pdfmake/package.json')),
  'fonts',
  'Roboto',
);
pdfmake.addFonts({
  Roboto: {
    normal: join(fontDirectory, 'Roboto-Regular.ttf'),
    bold: join(fontDirectory, 'Roboto-Medium.ttf'),
    italics: join(fontDirectory, 'Roboto-Italic.ttf'),
    bolditalics: join(fontDirectory, 'Roboto-MediumItalic.ttf'),
  },
});

/** Generates an internal sales ticket; monetary values are supplied by the caller. */
export async function createThermalTicketPdf(
  data: ThermalTicketData,
): Promise<Buffer> {
  const row = (label: string, value: string) => ({
    columns: [{ text: label }, { text: value, alignment: 'right', bold: true }],
    margin: [0, 3, 0, 3],
  });
  const separator = {
    text: '················································',
    color: '#b9c8bb',
    margin: [0, 8, 0, 8],
  };

  return pdfmake
    .createPdf({
      pageSize: { width: (80 * 72) / 25.4, height: 'auto' },
      pageMargins: [12, 18, 12, 18],
      defaultStyle: { font: 'Roboto', fontSize: 9, color: '#263c3e' },
      content: [
        { text: '✳', alignment: 'center', fontSize: 18, color: '#789680' },
        {
          text: 'mesa lista.',
          alignment: 'center',
          fontSize: 18,
          bold: true,
          margin: [0, 4, 0, 5],
        },
        {
          text: '¡Gracias por visitarnos!\nNota de venta interna',
          alignment: 'center',
          fontSize: 8,
          color: '#8b9e96',
          lineHeight: 1.4,
        },
        separator,
        row(
          data.orderNumbers.length === 1 ? 'Pedido' : 'Pedidos',
          data.orderNumbers.join(', '),
        ),
        row('Mesa', data.table),
        row('Fecha', data.date),
        separator,
        ...data.items.map((item) =>
          row(`${item.quantity} × ${item.name}`, item.amount),
        ),
        separator,
        { ...row('TOTAL', data.total), fontSize: 13 },
        row('Pago', data.paymentMethod),
        {
          text: 'Pedido a nombre de',
          alignment: 'center',
          color: '#627870',
          margin: [0, 16, 0, 4],
        },
        { text: data.customer, alignment: 'center', bold: true, fontSize: 14 },
        {
          text: 'Conserva este ticket para recoger tu pedido.\nNo es un comprobante electrónico.',
          alignment: 'center',
          fontSize: 8,
          color: '#8b9e96',
          margin: [0, 18, 0, 0],
          lineHeight: 1.4,
        },
      ],
    })
    .getBuffer();
}
