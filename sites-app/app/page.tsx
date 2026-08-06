import { siteBodyHtml } from "./generated-site";

export default function Home() {
  return <div dangerouslySetInnerHTML={{ __html: siteBodyHtml }} />;
}
