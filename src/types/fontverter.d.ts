declare module 'fontverter' {
  type FontFormat = 'truetype' | 'sfnt' | 'woff' | 'woff2';
  const fontverter: {
    convert(buffer: Buffer, toFormat: FontFormat, fromFormat?: FontFormat): Promise<Buffer>;
    detectFormat(buffer: Buffer): FontFormat;
  };
  export default fontverter;
}
