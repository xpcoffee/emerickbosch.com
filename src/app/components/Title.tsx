import React from "react";
import Link from "next/link";

const Title = ({
  titleText,
  className,
}: {
  titleText: string;
  className?: string;
}) => {
  return (
    <div
      className={`${className} text-gray-600 visited:text-gray-600 dark:text-gray-200 dark:visited:text-gray-200`}
    >
      <Link href="/">
        <div className="flex items-center">
          <div className="quicksand whitespace-nowrap text-xl text-gray-700 md:text-2xl dark:text-gray-200">
            {titleText}
          </div>
        </div>
      </Link>
    </div>
  );
};

export { Title };
