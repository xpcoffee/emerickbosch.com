import React from "react";
import Link from "next/link";

const Title = ({ titleText }: { titleText: string }) => (
  <Link href="/">{titleText}</Link>
);

export { Title };
