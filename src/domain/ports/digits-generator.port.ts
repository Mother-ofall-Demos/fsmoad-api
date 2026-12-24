/** Generates the requested number of decimal digits, including leading zeroes. */
export interface DigitsGeneratorPort {
    generate(count: number): string;
}
