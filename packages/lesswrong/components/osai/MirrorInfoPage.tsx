import React from "react";
import SingleColumnSection from "@/components/common/SingleColumnSection";
import RouteRoot from "@/components/layout/RouteRoot";

const titles = {
  contact: "Contact",
  terms: "Terms",
  privacy: "Privacy",
} as const;

export default function MirrorInfoPage({ page }: { page: keyof typeof titles }) {
  const title = titles[page];
  return <RouteRoot>
    <SingleColumnSection>
      <h1>{title}</h1>
      <p>You are on a test mirror of the original OSAI Defense forum.</p>
      <p>
        <a href={`https://forum.osaidefense.org/${page}`}>
          {title} on the original OSAI Defense forum
        </a>
      </p>
    </SingleColumnSection>
  </RouteRoot>;
}
