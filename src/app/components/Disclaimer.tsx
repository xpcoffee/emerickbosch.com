import { faExclamationTriangle } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React, { type PropsWithChildren } from "react";

const Disclaimer = ({
  children,
  heading,
}: PropsWithChildren<{ heading: string }>) => {
  return (
    <div className="my-5 flex items-center border-l-8 border-accent">
      <div className="flex w-10 justify-center text-accent">
        <FontAwesomeIcon icon={faExclamationTriangle} />
      </div>
      <div>
        <b>{heading ? heading : "Disclaimer"}</b>
        {children}
      </div>
    </div>
  );
};

export { Disclaimer };
