import React, { type PropsWithChildren } from "react";

type Props = PropsWithChildren<{
  heading?: string;
}>;

const Card = ({ children, heading }: Props) => {
  const header = heading ? (
    <h2 className="mt-2 text-xl">
      {heading}
    </h2>
  ) : undefined;

  return (
    <div className="my-5 flex border-l-8 border-mark">
      <div className="pl-8">
        {header}
        {children}
      </div>
    </div>
  );
};

export default Card;
