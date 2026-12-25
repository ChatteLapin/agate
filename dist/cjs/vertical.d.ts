/**
 * 'upright': one under another. 'combine': side by side in one cell.
 * 'open': a bracket that needs room before it. 'close': one that needs room after it. 'plain': left to the browser.
 */
export type VerticalKind = 'plain' | 'upright' | 'combine' | 'open' | 'close';
export interface VerticalRun {
    text: string;
    kind: VerticalKind;
}
/**
 * Styles for `verticalHtml`. For vertical text only: in horizontal text the brackets would get room too.
 * Put `class="agate-one-line"` on titles and labels that never wrap: that also keeps two digits in place with web fonts.
 */
export declare const verticalCss: string;
/** Cuts a text into runs and says how to set each. Joined together, the runs are the text again. */
export declare function verticalRuns(text: string): VerticalRun[];
/** The text as HTML, escaped. Takes plain text: do not escape it first. Needs `verticalCss`. */
export declare function verticalHtml(text: string): string;
/** About how long the text gets, in em. Letters on their side differ by font, and letter-spacing is not counted. */
export declare function verticalLength(text: string): number;
