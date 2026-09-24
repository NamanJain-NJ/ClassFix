import type { Metadata } from "next";
import { SimplePage } from "@/components/layout/simple-page";

export const metadata: Metadata = {
  title: "Contact",
  description: "How to reach ClassFix administrators once a campus contact channel is published.",
};

export default function ContactPage() {
  return (
    <SimplePage title="Contact">
      <p>
        A campus contact channel has not been published on this site. Do not use an unofficial
        address listed elsewhere as ClassFix support unless your administrator confirms it.
      </p>
      <p>
        If you already work with a campus administrator, ask them how ClassFix accounts and support
        will be issued.
      </p>
    </SimplePage>
  );
}
