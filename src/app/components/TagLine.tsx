import React from "react";

const ThisIsMySite = ({ className = "" }: { className?: string }) => {
  return (
    <p className={`${className} m-0 text-center text-[15px] lowercase tracking-[0.08em]`}>
      This is my site. Please treat it gently. ❤{"\uFE0E"}
    </p>
  );
};

export { ThisIsMySite };
