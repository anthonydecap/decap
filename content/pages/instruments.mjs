/** Instruments overview (Prismic page "instruments"): self-playing instruments and Brass Core. */
export default {
  type: "page",
  uid: "instruments",
  title: "Self-playing instruments",
  theme: "decap",
  meta_title: "Self-Playing Instruments | Decap Herentals",
  meta_description:
    "Self-playing accordion, pipes and percussion, played over MIDI and built in Herentals. Use one alone or combine them. Plus Brass Core robotic brass.",
  slices: [
    {
      type: "site_hero",
      primary: {
        layout: "Split",
        eyebrow: "Instruments",
        title: "Self-playing acoustic instruments, built in Herentals",
        intro: "An accordion, pipes and drums, played over MIDI. Use one on its own or combine them.",
        primary_cta_label: "Request a quote",
        primary_cta_link: "/contact",
        secondary_cta_label: "Virtual Orchestrion",
        secondary_cta_link: "/virtual-orchestrion",
        image_brief:
          "Accordion Pedestal, Pipe Cube and Percussion Unit lined up in the workshop, plain dark wall behind, camera at chest height, portrait 4:5",
      },
    },
    {
      type: "site_bento",
      primary: {
        title: "Choose your instrument",
        intro: "Each instrument plays on its own. Connect them over MIDI and they play together as one ensemble.",
      },
      items: [
        {
          size: "Large",
          style: "Light",
          title: "Accordion Pedestal & Cube",
          body: "An accordion with electronic key action and regulated airflow. Freestanding Pedestal or compact Cube, with MIDI in, out and thru.",
          link_label: "Accordion",
          link: "/accordion",
          image_brief: "Accordion Pedestal as a cut-out or on a plain backdrop, whole instrument in view",
        },
        {
          size: "Wide",
          style: "Light",
          title: "Modular pipe organ",
          body: "Up to seven ranks of wooden or metal pipes with a built-in silent blower.",
          link_label: "Modular pipe organ",
          link: "/modular-pipe-organ",
          image_brief: "Pipe Cube as a cut-out or on a plain backdrop, pipes in view",
        },
        {
          size: "Wide",
          style: "Light",
          title: "Percussion",
          body: "Drums plus tambourine, claves, woodblock, cowbell and shaker egg. Xylophone and metallophone too.",
          link_label: "Percussion",
          link: "/percussion-unit",
          image_brief: "Percussion Unit as a cut-out or on a plain backdrop, landscape",
        },
        {
          size: "Full",
          style: "Dark",
          title: "Brass Core",
          body: "Robotic brass from our Orchestrionix line. Brass Core plays a trumpet or trombone from your own audio.",
          link_label: "Brass Core",
          link: "/brass-core",
          image_brief: "Brass Core on a trombone, cut-out on a dark backdrop, landscape",
        },
      ],
    },
    {
      type: "site_text_media",
      primary: {
        title: "Why you will not find a price list here",
        body:
          "Each self-playing instrument is built around the instrument you choose, so the price follows your choices. Automating a Chinese accordion costs far less than an Italian one. For a pipe instrument you can have us make the pipes, or deliver your own. The same goes for drums, bars and cases.\n\nTell us what you have in mind and we send you a quote for exactly that instrument.",
        media_side: "Image left",
        aspect: "Landscape 4:3",
        cta_label: "Request a quote",
        cta_link: "/contact",
        image_brief: "Two accordions side by side on the workbench, one being fitted with the key action, 4:3",
      },
      items: [
        { point: "The instrument of your choice: budget or top quality" },
        { point: "Our pipes or your own" },
        { point: "Brass Core: one fixed price" },
      ],
    },
    {
      type: "site_text_media",
      primary: {
        title: "Play them alone or as one ensemble",
        body:
          "Every instrument speaks standard MIDI. Play live from a keyboard, sequencer or DAW, or connect several instruments and let each one take its own part of the same arrangement.\n\nVirtual Orchestrion drives the whole ensemble from one screen. The same instruments can also be built into the façade of a new Decap organ.",
        media_side: "Image right",
        aspect: "Landscape 4:3",
        cta_label: "Virtual Orchestrion",
        cta_link: "/virtual-orchestrion",
        image_brief: "A pianist and a self-playing accordion performing together on stage, 4:3",
        tone: "Tinted",
      },
      items: [
        { point: "MIDI in, out and thru on the Accordion Pedestal and Cube" },
        { point: "General MIDI drum notes on the percussion" },
        { point: "Live from a keyboard, sequencer or DAW" },
      ],
    },
    {
      type: "site_faq",
      primary: {
        title: "Choosing a self-playing instrument",
      },
      items: [
        {
          question: "Which instrument suits which use?",
          answer:
            "- **Café, shop window or home:** the Accordion Pedestal or Cube, with accompaniment from its own speakers.\n- **Events and touring:** the Cube formats are compact and transport-friendly.\n- **Your own performances or installations:** [Brass Core](/brass-core) plays the brass part you feed it.\n\nNot sure? Tell us where it will play and we suggest a set-up.",
        },
        {
          question: "Can the instruments play together?",
          answer:
            "Yes. They all use standard MIDI, so one arrangement can drive several instruments at once, each playing its own part. [Virtual Orchestrion](/virtual-orchestrion) is built to do exactly that.",
        },
        {
          question: "Can I play them live?",
          answer:
            "Yes. Connect a MIDI keyboard, controller, sequencer or DAW and the instruments respond in real time. The accordion's MIDI thru passes your playing on to the next instrument.",
        },
        {
          question: "What is the difference between the self-playing instruments and Brass Core?",
          answer:
            "The self-playing instruments are complete acoustic instruments that play over MIDI. [Brass Core](/brass-core), part of our [Orchestrionix](/orchestrionix) line, plays a trumpet or trombone from your own audio.",
        },
        {
          question: "Can these instruments be built into an organ?",
          answer: "Yes. The accordion, pipes and percussion can be built into the façade of a new [Decap organ](/organs).",
        },
        {
          question: "Do you deliver outside Belgium?",
          answer: "Yes, we ship worldwide. Decap instruments play in Europe, Japan, the US, Australia and across Asia. Shipping is part of your quote.",
        },
      ],
    },
    {
      type: "site_cta",
      primary: {
        eyebrow: "Choosing an instrument?",
        title: "Tell us where it will play",
        body: "A café, a stage, a museum or the street: describe the place and the music. We reply with the instrument or combination we would choose, and a quote.",
        primary_cta_label: "Request a quote",
        primary_cta_link: "/contact",
        secondary_cta_label: "Visit the shop",
        secondary_cta_link: "/shop",
        tone: "Dark band",
      },
    },
  ],
};
