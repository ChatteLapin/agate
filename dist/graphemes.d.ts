/** One at a time, so that a long text is read only as far as needed. */
export declare function graphemes(text: string): Generator<string, void, undefined>;
