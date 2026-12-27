/** The listing a dialer contact is being called about (e.g. a listing agent queued from Deal Search). */
export type DialListing = {
  address: string;
  mlsNumber: string;
  reasons: string[];
  flexmls: { href: string; copy: string };
  curbview: { href: string };
};
