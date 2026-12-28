/**
 * smARTvalve for organ builders (Prismic page "smartvalve-for-organ-builders"): the B2B page.
 * Message (Anthony, 2026-12-28): smARTvalve is a complete system (valves in their own valve panel, divider and
 * control boards, built-in blower, all in a smARTvalve chest), supplied to organ builders. No loose valves, no
 * self-assembly. The system is open: chests go into any façade or existing organ, play alongside an existing organ,
 * and take any MIDI. No prices, no competitor names, never name partners.
 */
export default {
  type: "page",
  uid: "smartvalve-for-organ-builders",
  title: "smARTvalve for organ builders",
  theme: "smartvalve",
  meta_title: "smARTvalve for Organ Builders | Proportional Pipe Valve System",
  meta_description: "smARTvalve is a complete wind system for organ builders: proportional pipe valves in their own chest with a built-in blower. Fits any organ, plays from any MIDI.",
  slices: [
    {
      type: "site_hero",
      primary: {
        layout: "Split",
        eyebrow: "smARTvalve for organ builders",
        title: "A complete wind system for every pipe",
        intro: "Proportional pipe valves, delivered in their own smARTvalve chest with built-in blower. Built into any façade or organ, played from any MIDI source.",
        primary_cta_label: "Request documentation",
        primary_cta_link: "#contact-form",
        secondary_cta_label: "Discover smARTvalve",
        secondary_cta_link: "/smartvalve",
        image_shape: "Landscape 4:3",
        image_fit: "Cover",
        image_brief: "A smARTvalve chest with its pipes in a flight case, a person next to it for scale",
      },
    },
    {
      type: "site_statement",
      primary: {
        statement: "smARTvalve is not a loose valve. *It is a system, and every part is built for the others.*",
        caption: "The valves, the valve panel they sit in, the electronics and the blower are designed, built and calibrated together in Herentals. That is how every pipe gets exactly the wind it needs, 2,000 times a second.",
      },
    },
    {
      type: "site_facts",
      primary: {
        layout: "Stats",
      },
      items: [
        { value: "2,000×", label: "a second, the pressure at every pipe is measured and corrected" },
        { value: "0-400%", label: "of the voiced pressure, in real time while you play" },
        { value: "10 ms", label: "to full pressure, without overshoot or dip" },
        { value: "3 Mbaud", label: "optical MIDI, over 200 m and more" },
      ],
    },
    {
      type: "site_bento",
      primary: {
        title: "Inside a smARTvalve chest",
        intro: "Every smARTvalve chest is a complete, self-contained unit. Connect power and MIDI, set the pipes on top, and it plays.",
        tone: "Dark band",
      },
      items: [
        {
          size: "Large",
          style: "Dark",
          title: "smARTvalves",
          body: "One proportional valve per pipe, each with its own pressure sensor, processor and silent voice-coil drive.",
          image_brief: "smARTvalves mounted in their chest, wired up",
        },
        {
          size: "Small",
          style: "Light",
          title: "The valve panel",
          body: "Milled for each organ, with built-in channels so every valve senses the pressure inside and outside the chest.",
          image_brief: "Topside of a CNC-milled valve panel",
        },
        {
          size: "Small",
          style: "Light",
          visual: "Chip",
          title: "Divider and control boards",
          body: "smARTvalve divider boards and control boards inside the chest connect every valve to MIDI.",
        },
        {
          size: "Small",
          style: "Accent",
          visual: "Wind",
          title: "Built-in blower",
          body: "Every chest has its own speed-controlled blower. No reservoir, no regulator.",
        },
        {
          size: "Small",
          style: "Light",
          visual: "Ports",
          title: "Optical MIDI",
          body: "One light cable to the console, 200 m and more, free of electrical interference.",
        },
      ],
    },
    {
      type: "site_text_media",
      primary: {
        title: "Why smARTvalve comes as a complete chest",
        body: "A smARTvalve regulates the wind a few millimetres from the pipe foot. To do that 2,000 times a second, it relies on the valve panel's pressure channels, on the boards that drive it and on a blower that works with it. Take one valve out of that system and it cannot do its job.\n\nThat is why we supply smARTvalve to organ builders as complete smARTvalve chests, designed for their organ and tested in our workshop before delivery. We do not sell loose valves or kits for self-assembly.",
        media_side: "Image right",
        aspect: "Square",
        media_background: "Card",
        image_brief: "A single smARTvalve with its electronics, product shot",
      },
      items: [
        { point: "Designed per organ, from the valve panel to the pipe layout" },
        { point: "Calibrated and tested as one unit in Herentals" },
        { point: "Supplied to organ builders and organ projects" },
      ],
    },
    {
      type: "site_card_grid",
      primary: {
        title: "A complete system that works with any organ",
        intro: "Complete does not mean closed. smARTvalve chests are made to fit into the organs and workflows organ builders already have.",
        columns: "2",
        card_style: "Text cards",
        tone: "Tinted",
      },
      items: [
        {
          title: "In a new organ or façade",
          body: "Chests are modular units, so they fit any façade or case, fixed or transportable. A full smARTvalve organ sets everything in software.",
        },
        {
          title: "Inside an existing organ",
          body: "smARTvalve chests can be built into an existing organ, to add ranks or new possibilities without rebuilding the instrument.",
        },
        {
          title: "Alongside an existing organ",
          body: "A smARTvalve chest can play together with an existing organ and its control system. We look at the limits of the original system per project.",
        },
        {
          title: "Played from anything that sends MIDI",
          body: "A console with MIDI output, a sequencer, a DAW or a computer. Every parameter is a standard MIDI controller.",
        },
      ],
    },
    {
      type: "site_text_media",
      primary: {
        title: "Exactly the right pressure, whatever the chest does",
        body: "Each valve measures and corrects the pressure to its pipe 2,000 times a second. In full chords, and even at half the normal chest pressure, every pipe gets exactly the pressure it is meant to have.\n\nThe pressure a pipe is voiced at is its Voiced Pipe Pressure, or VPP. You set it per pipe as a number, and it is stored in the valve. While you play, every pipe can go anywhere from 0 to 400% of its VPP: a pipe voiced at 80 mm plays anywhere between silence and 320 mm.",
        media_side: "Image left",
        aspect: "Landscape 4:3",
        image_brief: "smARTvalves with their electronics on the workbench",
        tone: "Tinted",
      },
      items: [
        { point: "Full pressure in about 10 ms, without overshoot or dip" },
        { point: "Self-calibrating: every valve learns from every attack" },
        { point: "VPP set per pipe, stored in the valve" },
        { point: "Silent voice-coil drive, not a solenoid" },
      ],
    },
    {
      type: "site_text_media",
      primary: {
        title: "Expression no mechanical valve can play",
        body: "Because smARTvalve is fully digital, you decide what drives it. Map the key position to the valve opening and it behaves like a position-following valve. Map velocity, aftertouch, an expression pedal or an automation curve, and the same pipe does what no mechanical valve can.\n\nEvery valve also has its own wind envelope and two vibratos, running on its own clock and locked to the MIDI clock, so the whole organ breathes together.\n\n- Crescendo and decrescendo on a held note\n- A full wind envelope and speech for every note\n- Two vibratos per pipe, up to ±75% depth each\n- Polyphonic aftertouch per pipe, channel aftertouch per rank\n- Classic on/off behaviour where the music asks for it",
        media_side: "Image right",
        aspect: "Square",
        media_background: "Card",
        image_brief: "A smARTvalve seen from above, its processor board visible",
      },
    },
    {
      type: "site_video",
      primary: {
        title: "One pipe, many sounds",
        intro: "With real-time control of the wind, a single pipe is no longer limited to one sound. Mauricio Silva Orendain, who researches microtonality, plays organ pipes through smARTvalve with a MIDI gesture ring.",
        video: "https://www.youtube.com/shorts/M4y9bnKHQeQ",
        caption: "Mauricio Silva Orendain controls organ pipes through smARTvalve with a MIDI gesture ring.",
        video_brief: "Mauricio Silva Orendain playing pipes through smARTvalve with a MIDI gesture ring",
      },
    },
    {
      type: "site_text_media",
      primary: {
        title: "Designed for your organ, stops set in software",
        body: "We design the valve panels and the pipe layout for each organ in PipeCreator, our own software. In its 3D view, PipeViewer, you see your organ before it is built.\n\nBecause every pipe has its own address, a stop is no longer fixed in the chest. Assign any combination of pipes to a stop, each with its own pressure settings, and change stops after installation. Once the organ plays, PipeCreator shows a live pressure curve and diagnostics for every valve.",
        media_side: "Image left",
        aspect: "Portrait 4:5",
        image_brief: "Render of a pipe on its smARTvalve valve panel",
      },
      items: [
        { point: "Valve panels and pipe layout designed in 3D" },
        { point: "Digital stops in any combination" },
        { point: "Firmware updates over MIDI, verified by every valve" },
      ],
    },
    {
      type: "site_facts",
      primary: {
        eyebrow: "At a glance",
        title: "smARTvalve specifications",
        layout: "Spec list",
      },
      items: [
        { label: "Supplied as", value: "Complete smARTvalve chests", note: "Valves, valve panel, boards and blower, designed per organ" },
        { label: "Pressure control", value: "Sensor and processor in every valve", note: "Measured and corrected 2,000 times a second" },
        { label: "Attack", value: "Full pressure in about 10 ms", note: "Without overshoot or dip" },
        { label: "Pressure range", value: "0-400% of the Voiced Pipe Pressure", note: "VPP set per pipe, stored in the valve" },
        { label: "Wind supply", value: "Built-in speed-controlled blower", note: "No external reservoir or regulator" },
        { label: "Drive", value: "Voice-coil actuator", note: "Silent and proportional, not a solenoid" },
        { label: "Wind envelope", value: "Delay, start level, attack, decay, sustain, release", note: "5 ms to 12.7 s, an adjustable curve per stage" },
        { label: "Vibratos", value: "Two, up to ±75% each", note: "Locked to the MIDI clock" },
        { label: "Control", value: "Standard MIDI, from any source", note: "Console, sequencer, DAW or computer" },
        { label: "Connection", value: "Optical MIDI, 3 Mbaud", note: "200 m and more" },
        { label: "Safety", value: "Watchdog and automatic all-notes-off" },
        { label: "Updates", value: "Firmware over MIDI, all valves at once", note: "Verified by every valve" },
      ],
    },
    {
      type: "site_quote",
      primary: {
        quote: "This technology essentially turns a pipe organ into a physical synthesizer.",
        name: "Studio 31, Basel",
        role: "On L'Explorateur, the transportable concert organ with smARTvalve on every pipe",
      },
    },
    {
      type: "site_steps",
      primary: {
        eyebrow: "Working with us",
        title: "From first question to a playing organ",
      },
      items: [
        { title: "Tell us about the project", body: "A new organ, a façade or an existing instrument: the number of pipes, the space and what the organ should do." },
        { title: "Technical documentation", body: "Specifications, dimensions and connections for your project, so your team can plan the integration." },
        { title: "Demonstration", body: "Hear smARTvalve on organ pipes, in our Herentals workshop or by video call." },
        { title: "Chests designed and built", body: "We design the smARTvalve chests for your organ, build and test them, and support your team with installation and configuration." },
      ],
    },
    {
      type: "site_faq",
      primary: {
        title: "Questions from organ builders",
      },
      items: [
        {
          question: "Can I buy a few loose smARTvalves?",
          answer: "No. smARTvalve only works as part of its own system: the valve panel with its pressure channels, the divider and control boards, and the built-in blower. We supply it to organ builders as complete smARTvalve chests, designed for the organ. We do not sell loose valves or kits for self-assembly.",
        },
        {
          question: "Can smARTvalve go into an existing organ?",
          answer: "Yes. smARTvalve chests can be built into an existing organ or set up alongside it, and play together with it. In a full smARTvalve organ everything is set in software; when smARTvalve extends an existing installation, the limits of its original control system apply. We look at every project first.",
        },
        {
          question: "Which consoles and control systems work with smARTvalve?",
          answer: "Anything that sends MIDI: a console with MIDI output, a sequencer, a DAW or a computer. Every parameter is a standard MIDI controller. Over Optical MIDI the console can be 200 m or more away.",
        },
        {
          question: "Do I need wind regulators or reservoirs?",
          answer: "No. Every smARTvalve chest has its own speed-controlled blower, and every valve regulates its own pipe 2,000 times a second.",
        },
        {
          question: "Can smARTvalve behave like a classic valve?",
          answer: "Yes. It can work as an on/off valve, follow the key position, or respond to velocity, aftertouch and any other MIDI you map to it. You choose per pipe and per stop.",
        },
        {
          question: "Can you hear the valve?",
          answer: "No. smARTvalve is driven by a silent voice-coil actuator, not a solenoid, and a filter keeps it from reacting to the pipe's own tone.",
        },
        {
          question: "Is smARTvalve proven in practice?",
          answer: "Yes. smARTvalve plays in L'Explorateur, Yves Rechsteiner's transportable concert organ with smARTvalve on every pipe: more than 30 performances since 2023, and set up in under two hours from the truck arriving. [Read the case study](/work/yves-rechsteiner).",
        },
        { question: "What does it cost?", answer: "That depends on the number of pipes and the project. Tell us about your organ and we send you a proposal." },
      ],
    },
    {
      type: "contact_form",
      primary: {
        eyebrow: "For organ builders",
        title: "Request documentation or a demonstration",
        intro: "Tell us about your workshop and your organ project. We reply personally.",
        recipient: "decap",
        topics: "Technical documentation, Demonstration, Proposal for a project, Integration question",
        default_topic: "Technical documentation",
        show_phone: true,
        show_location: false,
        message_placeholder: "Your workshop, the organ (new, façade or existing), the number of pipes and what you would like smARTvalve to do…",
        submit_label: "Send request",
        success_title: "Thank you",
        success_body: "Your request is with us. We reply personally with the information you asked for.",
        aside_title: "Decap Herentals",
        aside_body: "Langepad 51C, 2200 Herentals, Belgium\n\n+32 14 22 44 94\n\n[info@decap.be](mailto:info@decap.be)\n\nsmARTvalve is designed, built and programmed in our own workshop.",
      },
    },
  ],
};
