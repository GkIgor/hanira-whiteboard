export interface TextMeasurementOptions {
  readonly fontSize: number;
  readonly maxWidth: number;
  readonly lineHeightRatio?: number;
}

export interface TextMeasurement {
  readonly width: number;
  readonly height: number;
  readonly lineCount: number;
}

const AVERAGE_GLYPH_WIDTH_RATIO = 0.56;

export function measureTextBlock(
  text: string,
  options: TextMeasurementOptions,
): TextMeasurement {
  const lineHeight = options.fontSize * (options.lineHeightRatio ?? 1.35);
  const maxCharactersPerLine = Math.max(
    1,
    Math.floor(
      options.maxWidth / (options.fontSize * AVERAGE_GLYPH_WIDTH_RATIO),
    ),
  );
  const lines = text
    .split("\n")
    .flatMap((line) => wrapLine(line, maxCharactersPerLine));
  const longestLineLength = Math.max(...lines.map((line) => line.length), 0);

  return {
    width: Math.min(
      options.maxWidth,
      Math.ceil(
        longestLineLength * options.fontSize * AVERAGE_GLYPH_WIDTH_RATIO,
      ),
    ),
    height: Math.ceil(Math.max(1, lines.length) * lineHeight),
    lineCount: Math.max(1, lines.length),
  };
}

function wrapLine(
  line: string,
  maxCharactersPerLine: number,
): readonly string[] {
  if (line.length <= maxCharactersPerLine) {
    return [line];
  }

  const wrapped: string[] = [];
  for (let index = 0; index < line.length; index += maxCharactersPerLine) {
    wrapped.push(line.slice(index, index + maxCharactersPerLine));
  }

  return wrapped;
}
