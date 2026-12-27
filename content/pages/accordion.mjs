/** Accordion Pedestal & Cube (Prismic page "accordion"). Replaces the old instrument_* page, 2026-12-27. */
export default {
  type: "page",
  uid: "accordion",
  title: "Accordion Pedestal & Cube",
  theme: "decap",
  meta_title: "Accordion Pedestal & Cube | Decap Herentals",
  meta_description:
    "A self-playing acoustic accordion with closed-loop wind control for crescendo, accents and vibrato. Freestanding Pedestal or compact Cube, played over MIDI.",
  slices: [
    {
      type: "site_hero",
      primary: {
        layout: "Split",
        title: "Accordion Pedestal & Cube",
        intro: "An acoustic accordion that plays itself, with the dynamics of a player. Freestanding Pedestal or compact Cube.",
        primary_cta_label: "Request a quote",
        primary_cta_link: "/contact",
        secondary_cta_label: "Virtual Orchestrion",
        secondary_cta_link: "/virtual-orchestrion",
        image_fit: "Contain",
        image_brief: "Accordion Pedestal as a cut-out, whole instrument in view, portrait",
      },
    },
    {
      type: "site_statement",
      primary: {
        eyebrow: "Since 2004",
        statement:
          "With the Accordion Pedestal came a new wind control system. *It lets the accordion play with every nuance of a player.*",
        caption:
          "A quiet blower with closed-loop pressure control replaces the bellows. The air pressure shapes every note: crescendo, diminuendo, accents and vibrato. Decap has built self-playing accordions into its organs since 1933; in 2004 the accordion became an instrument of its own.",
      },
    },
    {
      type: "site_bento",
      primary: {
        title: "How it plays itself",
        intro: "The keys are moved electronically, the air is regulated and the sound comes from the accordion's own reeds.",
      },
      items: [
        {
          size: "Large",
          style: "Dark",
          visual: "Wind",
          title: "Closed-loop wind control",
          body: "A quiet blower and pressure control replace the bellows. Crescendo, diminuendo, accents and LFO vibrato come from the air, as they do for a player.",
        },
        {
          size: "Wide",
          style: "Light",
          visual: "Velocity",
          title: "Electronic key action",
          body: "Fast PWM-controlled actuators press the keys. An FPGA times every key and register.",
        },
        {
          size: "Wide",
          style: "Light",
          visual: "Ports",
          title: "MIDI in, out and thru",
          body: "Play it live from a keyboard or DAW, or link it to other Decap instruments.",
        },
      ],
    },
    {
      type: "site_film",
      primary: {
        style: "Cinema",
        title: "Hear the accordion play",
        video: "https://www.youtube.com/watch?v=H6u7nLRPBR4",
        button_label: "Watch the film",
      },
    },
    {
      type: "site_tiles",
      items: [
        {
          size: "Half",
          style: "Light",
          eyebrow: "Accordion Pedestal",
          title: "Freestanding",
          tagline: "The base holds the wind system, electronics, player and speakers.",
          primary_label: "Request a quote",
          primary_link: "/contact",
          show_buttons: false,
          image_fit: "Contain",
          image_position: "Bottom",
          image_size: "100%",
          image_brief: "Accordion Pedestal as a cut-out, whole instrument",
        },
        {
          size: "Half",
          style: "Dark",
          eyebrow: "Accordion Cube",
          title: "Compact",
          tagline: "Easy to transport, for events, touring and installations.",
          primary_label: "Request a quote",
          primary_link: "/contact",
          show_buttons: false,
          image_fit: "Contain",
          image_position: "Bottom",
          image_size: "100%",
          image_brief: "Accordion Cube as a cut-out, whole instrument",
        },
      ],
    },
    {
      type: "site_gallery",
      primary: {
        title: "Built around the accordion you choose",
        intro: "Piano or button keyboard, budget or top quality, and the finish of the base. A few we built.",
      },
      items: [
        { label: "Pedestal", title: "High-gloss white, red accordion", fit: "Whole, light backdrop", image_brief: "White Accordion Pedestal, cut-out" },
        { label: "Pedestal", title: "Pearl white with gold, button accordion", fit: "Whole, light backdrop", image_brief: "Pearl white Accordion Pedestal, cut-out" },
        { label: "Pedestal", title: "Gloss black", fit: "Whole, light backdrop", image_brief: "Black Accordion Pedestal, cut-out" },
        { label: "Pedestal", title: "Walnut", fit: "Whole, light backdrop", image_brief: "Walnut Accordion Pedestal, cut-out" },
        { label: "Cube", title: "Accordion Cube", fit: "Whole, light backdrop", image_brief: "Accordion Cube, cut-out" },
        { label: "Pedestal", title: "Walnut, at home", image_brief: "Walnut Accordion Pedestal in a living room, 3:2" },
      ],
    },
    {
      type: "site_text_media",
      primary: {
        title: "Plays along with every Decap instrument",
        body:
          "The accordion speaks standard MIDI. Link it to pipes, percussion or a Decap organ and it plays its own part of the same arrangement, in time with the rest.\n\nVirtual Orchestrion controls the accordion and the whole ensemble from one screen.",
        media_side: "Image right",
        aspect: "Landscape 4:3",
        cta_label: "Virtual Orchestrion",
        cta_link: "/virtual-orchestrion",
        image_brief: "A pianist and the self-playing accordion on stage, 4:3",
        tone: "Tinted",
      },
      items: [
        { point: "MIDI in, out and thru" },
        { point: "Controlled by Virtual Orchestrion" },
        { point: "Live from a keyboard, sequencer or DAW" },
      ],
    },
    {
      type: "site_facts",
      primary: {
        title: "At a glance",
        layout: "Spec list",
      },
      items: [
        { label: "Sound", value: "The accordion's own reeds" },
        { label: "Key action", value: "PWM actuators, FPGA control" },
        { label: "Wind", value: "Quiet blower, closed-loop pressure" },
        { label: "Expression", value: "Crescendo, diminuendo, accents and LFO vibrato" },
        { label: "MIDI", value: "In, out and thru" },
        { label: "Control", value: "Virtual Orchestrion, keyboard or DAW" },
        { label: "Player", value: "Touchscreen, MIDI and MP3 on SD card" },
        { label: "Accompaniment", value: "GM sound module, speakers, subwoofer" },
        { label: "Formats", value: "Pedestal or Cube" },
        { label: "Price", value: "On quote" },
      ],
    },
    {
      type: "site_faq",
      primary: {
        title: "Questions about the accordion",
      },
      items: [
        {
          question: "Which accordion do you automate?",
          answer:
            "The one you choose, from budget to top quality, with a piano or button keyboard. Automating a Chinese accordion costs far less than an Italian one. Tell us what you have in mind and we quote for exactly that instrument.",
        },
        {
          question: "Pedestal or Cube?",
          answer:
            "The Pedestal is a freestanding instrument for a café, a shop window or your home. The Cube is compact and easy to transport, for events and touring.",
        },
        {
          question: "Can it play together with my other Decap instruments?",
          answer:
            "Yes. It speaks standard MIDI, so it can play along with [pipes](/pipes), [percussion](/percussion-unit) or a [Decap organ](/organs), each playing its own part. [Virtual Orchestrion](/virtual-orchestrion) controls the whole ensemble.",
        },
        {
          question: "Can I play it live?",
          answer:
            "Yes. Connect a MIDI keyboard, controller, sequencer or DAW and the accordion responds in real time. MIDI thru passes your playing on to the next instrument.",
        },
        {
          question: "Does it need a computer to play?",
          answer:
            "No. The built-in touchscreen player plays MIDI and MP3 files from an SD card, with accompaniment from the General MIDI sound module, speakers and subwoofer.",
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
        title: "Tell us which accordion you have in mind",
        body: "Piano or button, Pedestal or Cube, and the finish you like. We send a quote for exactly that instrument.",
        primary_cta_label: "Request a quote",
        primary_cta_link: "/contact",
        secondary_cta_label: "All instruments",
        secondary_cta_link: "/instruments",
        tone: "Dark band",
      },
    },
  ],
};
