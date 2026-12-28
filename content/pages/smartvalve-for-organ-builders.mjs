/**
 * smARTvalve for organ builders (Prismic page "smartvalve-for-organ-builders"): the B2B page.
 * Message (Anthony, 2026-12-28): smARTvalve is a complete system (valves in their own valve panel, divider and
 * control boards, built-in blower, all in a smARTvalve chest), supplied to organ builders. No loose valves, no
 * self-assembly. The system is open: chests go into any façade or existing organ, play alongside an existing organ,
 * and take any MIDI. No prices, no competitor names, never name partners.
 * Nothing that is already on /smartvalve (technology, expression, VPP, digital stops, Optical MIDI, specs, lab videos):
 * this page is about buying and integrating chests, and links to /smartvalve for the rest.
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
        image_brief: "A smARTvalve chest with its pipes in a flight case, a person next to it for scale"
      }
    },
    {
      type: "site_statement",
      primary: {
        statement: "smARTvalve is not a loose valve. *It is a system, and every part is built for the others.*",
        caption: "The valves, the valve panel they sit in, the electronics and the blower are designed, built and calibrated together in Herentals. That is how every pipe gets exactly the wind it needs, 2,000 times a second."
      }
    },
    {
      type: "site_bento",
      primary: {
        title: "Inside a smARTvalve chest",
        intro: "Every smARTvalve chest is a complete, self-contained unit. Connect power and MIDI, set the pipes on top, and it plays.",
        tone: "Dark band"
      },
      items: [
        {
          size: "Large",
          style: "Dark",
          title: "smARTvalves",
          body: "One proportional valve per pipe, each with its own pressure sensor, processor and silent voice-coil drive.",
          image_brief: "smARTvalves mounted in their chest, wired up"
        },
        {
          size: "Small",
          style: "Light",
          title: "The valve panel",
          body: "Milled for each organ, with built-in channels so every valve senses the pressure inside and outside the chest.",
          image_brief: "Topside of a CNC-milled valve panel"
        },
        {
          size: "Small",
          style: "Light",
          visual: "Chip",
          title: "Divider and control boards",
          body: "smARTvalve divider boards and control boards inside the chest connect every valve to MIDI."
        },
        {
          size: "Wide",
          style: "Accent",
          visual: "Wind",
          title: "Built-in blower",
          body: "Every chest has its own speed-controlled blower. No reservoir, no regulator."
        }
      ]
    },
    {
      type: "site_text_media",
      primary: {
        title: "Why smARTvalve comes as a complete chest",
        body: "A smARTvalve regulates the wind a few millimetres from the pipe foot. To do that 2,000 times a second, it relies on the valve panel's pressure channels, on the boards that drive it and on a blower that works with it. Take one valve out of that system and it cannot do its job.\n\nThat is why we supply smARTvalve to organ builders as complete smARTvalve chests, designed for their organ and tested in our workshop before delivery. We do not sell loose valves or kits for self-assembly.",
        media_side: "Image right",
        aspect: "Square",
        media_background: "Card",
        image_brief: "A single smARTvalve with its electronics, product shot"
      },
      items: [
        {
          point: "Designed per organ, from the valve panel to the pipe layout"
        },
        {
          point: "Calibrated and tested as one unit in Herentals"
        },
        {
          point: "Supplied to organ builders and organ projects"
        }
      ]
    },
    {
      type: "site_card_grid",
      primary: {
        title: "A complete system that works with any organ",
        intro: "Complete does not mean closed. smARTvalve chests are made to fit into the organs and workflows organ builders already have.",
        columns: "2",
        card_style: "Text cards",
        tone: "Tinted"
      },
      items: [
        {
          title: "In a new organ or façade",
          body: "Chests are modular units, so they fit any façade or case, fixed or transportable. A full smARTvalve organ sets everything in software."
        },
        {
          title: "Inside an existing organ",
          body: "smARTvalve chests can be built into an existing organ, to add ranks or new possibilities without rebuilding the instrument."
        },
        {
          title: "Alongside an existing organ",
          body: "A smARTvalve chest can play together with an existing organ and its control system. We look at the limits of the original system per project."
        },
        {
          title: "Played from anything that sends MIDI",
          body: "A console with MIDI output, a sequencer, a DAW or a computer. Every parameter is a standard MIDI controller."
        }
      ]
    },
    {
      type: "site_text_media",
      primary: {
        title: "Designed for your organ in PipeCreator",
        body: "We design the valve panels and the pipe layout of every smARTvalve chest in PipeCreator, our own software. In its 3D view, PipeViewer, you and your team see the organ before it is built.\n\nOnce the organ plays, PipeCreator shows a live pressure curve for every pipe next to the expected curve, and a diagnostics table for all valves.",
        media_side: "Image left",
        aspect: "Portrait 4:5",
        image_brief: "Render of a pipe on its smARTvalve valve panel"
      },
      items: [
        {
          point: "Valve panels and pipe layout designed in 3D"
        },
        {
          point: "See the organ before it is built"
        },
        {
          point: "Live pressure curve and diagnostics for every valve"
        }
      ]
    },
    {
      type: "site_quote",
      primary: {
        quote: "This technology essentially turns a pipe organ into a physical synthesizer.",
        name: "Studio 31, Basel",
        role: "On L'Explorateur, the transportable concert organ with smARTvalve on every pipe"
      }
    },
    {
      type: "site_steps",
      primary: {
        eyebrow: "Working with us",
        title: "From first question to a playing organ"
      },
      items: [
        {
          title: "Tell us about the project",
          body: "A new organ, a façade or an existing instrument: the number of pipes, the space and what the organ should do."
        },
        {
          title: "Technical documentation",
          body: "Specifications, dimensions and connections for your project, so your team can plan the integration."
        },
        {
          title: "Demonstration",
          body: "Hear smARTvalve on organ pipes, in our Herentals workshop or by video call."
        },
        {
          title: "Chests designed and built",
          body: "We design the smARTvalve chests for your organ, build and test them, and support your team with installation and configuration."
        }
      ]
    },
    {
      type: "site_faq",
      primary: {
        title: "Questions from organ builders"
      },
      items: [
        {
          question: "Can I buy a few loose smARTvalves?",
          answer: "No. smARTvalve only works as part of its own system: the valve panel with its pressure channels, the divider and control boards, and the built-in blower. We supply it to organ builders as complete smARTvalve chests, designed for the organ. We do not sell loose valves or kits for self-assembly."
        },
        {
          question: "Can smARTvalve go into an existing organ?",
          answer: "Yes. smARTvalve chests can be built into an existing organ or set up alongside it, and play together with it. In a full smARTvalve organ everything is set in software; when smARTvalve extends an existing installation, the limits of its original control system apply. We look at every project first."
        },
        {
          question: "Is smARTvalve proven in practice?",
          answer: "Yes. smARTvalve plays in L'Explorateur, Yves Rechsteiner's transportable concert organ with smARTvalve on every pipe: more than 30 performances since 2023, and set up in under two hours from the truck arriving. [Read the case study](/work/yves-rechsteiner)."
        },
        {
          question: "What does it cost?",
          answer: "That depends on the number of pipes and the project. Tell us about your organ and we send you a proposal."
        }
      ]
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
        aside_body: "Langepad 51C, 2200 Herentals, Belgium\n\n+32 14 22 44 94\n\n[info@decap.be](mailto:info@decap.be)\n\nsmARTvalve is designed, built and programmed in our own workshop."
      }
    }
  ]
};
