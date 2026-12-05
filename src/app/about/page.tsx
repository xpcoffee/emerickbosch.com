import React from "react";
import { Layout } from "~/app/components/Layout";
import { AboutImage } from "~/app/components/AboutImage";
import Link from "next/link";

const AboutPage = () => {
  return (
    <Layout>
      <div className="flex justify-center text-center">
        <div style={{ maxWidth: "800px" }} className="w-9/12">
          <h2>Hi, there! 👋</h2>
          <div className="flex justify-center">
            <AboutImage />
          </div>
          <p>I am Emerick; you can also call me Rick.</p>
          <p>
            I build software systems. I strive to build them to leave a positive
            impact on those who use them, to build them sustainably, and to
            build them alongside excellent people. I am currently based in the
            Nederlands 🇳🇱.
          </p>
          <br />
          <Link
            href="/"
            className={
              "mt-2" +
              " quicksand text-gray-600 visited:text-gray-600 hover:text-orange-500 visited:hover:text-orange-500" +
              " dark:text-gray-300 dark:visited:text-gray-300 dark:hover:text-orange-400 dark:visited:hover:text-orange-400" +
              " border-b-2 border-dotted border-gray-600 pb-1"
            }
          >
            Back to landing page
          </Link>
        </div>
      </div>
    </Layout>
  );
};

export default AboutPage;
