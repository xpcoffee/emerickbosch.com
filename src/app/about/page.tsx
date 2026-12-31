import React from "react";
import { Layout } from "~/app/components/Layout";
import { AboutImage } from "~/app/components/AboutImage";

const AboutPage = () => {
  return (
    <Layout>
      <div className="mx-auto max-w-[760px] text-xl leading-normal md:text-2xl md:leading-normal">
        <h1 className="mb-6 text-[clamp(34px,4vw,48px)]">Hi, there!</h1>
        <AboutImage />
        <p>I am Emerick; you can also call me Rick.</p>
        <p>
          I build software systems. I strive to build them to leave a positive
          impact on those who use them, to build them sustainably, and to build
          them alongside excellent people. I am currently based in the
          Nederlands 🇳🇱.
        </p>
      </div>
    </Layout>
  );
};

export default AboutPage;
