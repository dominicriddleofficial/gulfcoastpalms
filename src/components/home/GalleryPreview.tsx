import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import job1 from "@img/gallery/job-1.jpeg?format=webp&quality=78&w=240;360;480;640;960;1280&as=srcset";
import job2 from "@img/gallery/job-2.jpeg?format=webp&quality=78&w=240;360;480;640;960;1280&as=srcset";
import job3 from "@img/gallery/job-3.jpeg?format=webp&quality=78&w=240;360;480;640;960;1280&as=srcset";
import job4 from "@img/gallery/job-4.jpeg?format=webp&quality=78&w=240;360;480;640;960;1280&as=srcset";
import job6 from "@img/gallery/job-6.jpeg?format=webp&quality=78&w=240;360;480;640;960;1280&as=srcset";
import job11 from "@img/gallery/job-11.jpeg?format=webp&quality=78&w=240;360;480;640;960;1280&as=srcset";
import { workPhotos } from "@/data/workGallery";

const pairSizes = "(min-width: 1536px) 660px, (min-width: 1024px) calc((100vw - 208px) / 2), (min-width: 768px) calc((100vw - 144px) / 2), calc((100vw - 108px) / 2)";
const gridSizes = "(min-width: 1536px) 322px, (min-width: 1024px) calc((100vw - 240px) / 4), (min-width: 768px) calc((100vw - 176px) / 4), calc((100vw - 108px) / 2)";

const previewImages = [
  { srcSet: job11, ...workPhotos[10] },
  { srcSet: job2, ...workPhotos[1] },
  { srcSet: job1, ...workPhotos[0] },
  { srcSet: job6, ...workPhotos[5] },
  { srcSet: job3, ...workPhotos[2] },
  { srcSet: job4, ...workPhotos[3] },
];

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.1, duration: 0.6, ease: [0.25, 0.46, 0.45, 0.94] as const },
  }),
};

const GalleryPreview = () => (
  <section className="section-padding bg-palm-dark">
    <div className="container mx-auto">
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-100px" }}
        className="text-center mb-12"
      >
        <motion.p variants={fadeUp} custom={0} className="font-body text-sm uppercase tracking-[0.2em] text-palm-gold font-semibold mb-3">
          Our Work
        </motion.p>
        <motion.h2 variants={fadeUp} custom={1} className="font-display text-4xl md:text-5xl font-bold text-primary-foreground mb-4">
          Jobs Completed
        </motion.h2>
        <motion.p variants={fadeUp} custom={2} className="font-body text-palm-sand/80 max-w-2xl mx-auto">
          From waterfront estates to commercial properties — see the results that keep our clients coming back.
        </motion.p>
      </motion.div>

      {/* Featured portrait pair */}
      <div className="grid grid-cols-2 gap-3 md:gap-4 mb-3 md:mb-4">
        {previewImages.slice(0, 2).map((img, i) => (
          <motion.div
            key={i}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={fadeUp}
            custom={i}
            className="group relative overflow-hidden rounded-xl"
          >
            <img
              src={img.src}
              srcSet={img.srcSet}
              sizes={pairSizes}
              alt={img.alt}
              className="w-full h-full object-cover aspect-[3/4] group-hover:scale-105 transition-transform duration-700"
              loading="lazy"
              decoding="async"
              width={img.width}
              height={img.height}
            />
            <div className="absolute inset-0 bg-palm-dark/0 group-hover:bg-palm-dark/30 transition-colors duration-300" />
          </motion.div>
        ))}
      </div>

      {/* Remaining grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        {previewImages.slice(2).map((img, i) => (
          <motion.div
            key={i + 2}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
            variants={fadeUp}
            custom={i + 2}
            className="group relative overflow-hidden rounded-xl"
          >
            <img
              src={img.src}
              srcSet={img.srcSet}
              sizes={gridSizes}
              alt={img.alt}
              className="w-full h-full object-cover aspect-square group-hover:scale-105 transition-transform duration-700"
              loading="lazy"
              decoding="async"
              width={img.width}
              height={img.height}
            />
            <div className="absolute inset-0 bg-palm-dark/0 group-hover:bg-palm-dark/30 transition-colors duration-300" />
          </motion.div>
        ))}
      </div>

      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true }}
        variants={fadeUp}
        custom={0}
        className="text-center mt-10"
      >
        <Link
          to="/jobs"
          className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-primary text-primary-foreground font-body font-semibold hover:bg-palm-light transition-colors"
        >
          View All Completed Jobs <ArrowRight className="w-4 h-4" />
        </Link>
      </motion.div>
    </div>
  </section>
);

export default GalleryPreview;
