/**
 * What a dialer contact is being called about: a listing (a listing agent queued from Deal Search, with its
 * MLS # and links) or just a property address (a row of an uploaded list).
 */
export type DialListing = {
  address: string;
  mlsNumber?: string;
  reasons: string[];
  flexmls?: { href: string; copy: string };
  curbview?: { href: string };
  /** Other numbers on file to try when the main one doesn't answer (uploaded rows with several phone columns). */
  phones?: string[];
};
