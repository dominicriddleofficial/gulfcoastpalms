import { Link } from "react-router-dom";
import type { JourneyBlock } from "@/data/marketingJourney";
export default function MarketingJourney({ blocks }: { blocks: JourneyBlock[] }) {
  return <div className="space-y-8">{blocks.map(block => <div key={block.heading}>
    <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground mb-4">{block.heading}</h2>
    {block.paragraphs?.map(p => <p key={p} className="font-body text-muted-foreground leading-relaxed mb-4">{p}</p>)}
    {block.list && <ul className="list-disc pl-6 space-y-2 font-body text-muted-foreground mb-4">{block.list.map(p => <li key={p}>{p}</li>)}</ul>}
    {block.links && <ul className="flex flex-wrap gap-x-6 gap-y-3 font-body">{block.links.map(link => <li key={link.href}><Link className="text-primary underline underline-offset-4" to={link.href}>{link.label}</Link></li>)}</ul>}
  </div>)}</div>;
}
