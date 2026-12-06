import { Link } from "react-router";
import { EmptyState } from "@/components/ui/EmptyState";
import { Page } from "@/components/ui/Page";
import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <Page>
      <EmptyState title="This page wandered off." body="Nothing lives at this address." action={<Link to="/"><Button variant="secondary">Back to Today</Button></Link>} />
    </Page>
  );
}
