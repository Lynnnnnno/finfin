import type { CombinedFunding } from "../lib/alignment";
import { formatSGDWhole } from "../lib/money";

/** One plain sentence on whether the goals can all be funded together. */
export default function FundingLine({ funding }: { funding: CombinedFunding }) {
  switch (funding.state) {
    case "none":
      return <>No goals left to fund right now.</>;
    case "unknown":
      return (
        <>
          Your goals need <b>{formatSGDWhole(funding.needed)}</b> a month in total. After one more check-in, finfin can compare that with your pace.
        </>
      );
    case "covered":
      return (
        <>
          Your goals need <b>{formatSGDWhole(funding.needed)}</b> a month in total. Your recent pace is <b>{formatSGDWhole(funding.pace!)}</b>, so you're covering them together.
        </>
      );
    case "short":
      return (
        <>
          Your goals need <b>{formatSGDWhole(funding.needed)}</b> a month in total. Your recent pace is <b>{formatSGDWhole(funding.pace!)}</b>, which is <b>{formatSGDWhole(funding.gap!)}</b> a month short.
        </>
      );
  }
}
