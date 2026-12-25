export interface RubyRun {
    text: string;
    /** The reading of the whole run; a list when there is one for each character; null for text without a reading. */
    ruby: string | readonly string[] | null;
}
/**
 * How readings are marked. A pattern: its first group that matched is the text, the second the reading,
 * so `/\{([^{}|]+)\|([^{}]+)\}/` reads `{漢字|かんじ}`. Both have to be inside the match. Or a function that returns the runs of a text, in order.
 */
export type RubyMarkup = RegExp | ((text: string) => Iterable<RubyRun>);
/** The text in runs, with and without a reading. Joined, their `text` is the text without the marks. */
export declare function rubyRuns(text: string, markup: RubyMarkup): RubyRun[];
/** The text without marks and readings: for a page title, an `alt`, searching, or measuring the width. */
export declare function rubyText(text: string, markup: RubyMarkup): string;
/**
 * Styles for `rubyHtml`: copying leaves the readings out, they take neither the tracking nor the leading of the text, and
 * where there is room between the lines (a `line-height` of about 1.8) they do not push them apart.
 */
export declare const rubyCss = ".agate-ruby>rt{-webkit-user-select:none;user-select:none;letter-spacing:0;line-height:1;margin-block-start:-.8em}";
export interface RubyHtmlOptions {
    /**
     * Turns the text itself, not the readings, into HTML; `verticalHtml` for vertical text. Has to escape. Default: escapes.
     * It gets one piece at a time: a run, or a single character when each has its own reading.
     */
    html?: ((text: string) => string) | undefined;
}
/**
 * The text as HTML with `<ruby>`, escaped. Takes plain text with marks: do not escape it first.
 * Where ruby is not supported, the reading follows in brackets: 漢字（かんじ）.
 */
export declare function rubyHtml(text: string, markup: RubyMarkup, options?: RubyHtmlOptions): string;
