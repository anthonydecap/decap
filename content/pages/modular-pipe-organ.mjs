/**
 * The modular pipe organ (Prismic page "modular-pipe-organ"): the consumer page for owning a smARTvalve chest.
 * Vision (Anthony, 2026-12-30): selling individual modular chests becomes Decap's bread and butter, next to
 * supplying organ builders. For the first time a top-of-the-range pipe organ fits at home, in the studio, in
 * theatres, on stage and on the road. Audience: contemporary musicians AND music institutions (music schools
 * struggle to teach the organ because the instrument is usually in a church, bound to that building and its
 * schedule). The configurator (/configurator, its page stays as it is) is the heart of the offer.
 * The block "modular pipe organ" IS the wind synthesizer (user, 2026-12-30): the chests sold individually,
 * configured in the configurator. FACTS: L'Explorateur = the world's first wind synthesizer.
 * Rules: no prices beyond the configurator's live estimate, no lead-time promises, never name partners.
 * Claims grounded in content/FACTS.md (chest system 2026-12-28, L'Explorateur figures, volume-controllable,
 * any-MIDI mapping). Traditional-valve comparison stays on category level.
 * This page replaces /pipes (user, 2026-12-30): wooden or metal pipes, every chest has its own built-in blower.
 * The century of transportable organs is about DANCE organs; a transportable pipe organ as in church is the new part.
 * Never mention delivery or set-up by Decap here: that is only for dance organs (user, 2026-12-30).
 * Main point (user, 2026-12-30): a chest is a module, made to be combined. It can join a traditional organ and add far more
 * possibilities, and for a big hall you add modules (a Principal, a Traverse flute). Keep this in the hero, block 3 and the FAQ.
 * The FAQ answer on metal pipes says the configurator shows wooden ranks: change it when metal ranks are added there.
 * The film stays inside the page width (user, 2026-12-30: not full width). Its chapters are the ones in the YouTube description.
 * The pictures belong to the user, who changes them in Prismic (user, 2026-12-30: "make sure to not overwrite them"). So never
 * rebuild this page from this file with migrate.mjs: that would drop their pictures. Edit the live documents instead.
 */
export default {
  type: "page",
  uid: "modular-pipe-organ",
  title: "The modular pipe organ",
  theme: "decap",
  meta_title: "The Modular Pipe Organ: a Wind Synthesizer | Decap",
  meta_description: "The smARTvalve chest is a modular pipe organ for home, studio, stage and school. Combine several, or add one to an existing organ. Configure yours in 3D.",
  slices: [
    {
      type: "site_hero",
      primary: {
        layout: "Split",
        eyebrow: "The wind synthesizer",
        title: "A pipe organ of your own",
        intro: "The smARTvalve chest is a top-of-the-range modular pipe organ: play one, combine several, or add one to an existing organ.",
        primary_cta_label: "Configure your chest",
        primary_cta_link: "/configurator",
        secondary_cta_label: "How smARTvalve works",
        secondary_cta_link: "/smartvalve",
        image_shape: "Landscape 4:3",
        image_fit: "Contain",
        image_brief: "One modular pipe organ as a cut-out: wooden pipes on a chest in a flight case"
      }
    },
    {
      type: "site_statement",
      primary: {
        statement: "For the first time, a pipe organ like the one in church travels reliably. *One chest, a power socket and MIDI, and you play.*",
        caption: "Decap has built modular, transportable dance organs for more than a century. That knowledge now goes into the smARTvalve chest: pipes, valves, electronics and blower in one unit, with more expression than any traditional organ action."
      }
    },
    {
      type: "site_text_media",
      primary: {
        title: "One chest is a whole organ",
        body: "A smARTvalve chest is a complete instrument: your pipes on a made-to-measure chest, one smARTvalve at every pipe, the control electronics and a built-in blower. Connect power and a MIDI source, and it plays.\n\n- **Your pipes:** wooden or metal; you choose the ranks and the notes each rank covers\n- **Your layout:** pipes in a straight row, an arc or any arrangement you draw\n- **Your sound:** the wind at every pipe is controlled individually, 2,000 times a second, with stops defined in software\n\nThat much control has a name: the wind synthesizer. Wind and pipes, played with the freedom of a synthesizer.",
        media_side: "Image right",
        aspect: "Square",
        media_background: "Same as section",
        image_brief: "One module with metal pipes in a large hall"
      }
    },
    {
      type: "site_card_grid",
      primary: {
        title: "Made to be combined, even\u00a0with a traditional organ",
        columns: "2",
        card_style: "Case cards",
        tone: "Tinted"
      },
      items: [
        {
          title: "New possibilities for an existing organ",
          body: "Place a chest with a traditional organ and they play together. The chest adds what traditional valves can't do: wind that follows your playing at every pipe, and stops made in software. It has its own blower, so the organ itself does not have to be rebuilt.",
          image_brief: "Several modules in a church"
        },
        {
          title: "More modules for a bigger hall",
          body: "One chest can already fill a hall. For a bigger one you add modules: a Principal, a Traverse flute or any other rank. Together they play as one organ, like the twelve modules of L'Explorateur.",
          image_brief: "An organist and other musicians on stage in front of several pipe modules"
        }
      ]
    },
    {
      type: "site_film",
      primary: {
        style: "Editorial",
        title: "See how it works",
        intro: "Seppe Verbist, Tony Decap's right-hand man, explains smARTvalve and the modular idea, and shows L'Explorateur in the field. 33\u00a0minutes, in\u00a0English.",
        video: "https://www.youtube.com/watch?v=JmggWKuP3Gw"
      },
      items: [
        { time: "6:31", label: "Introducing smARTvalve" },
        { time: "15:09", label: "The modular idea" },
        { time: "19:18", label: "L'Explorateur in the field" },
        { time: "29:13", label: "The future of the organ" }
      ]
    },
    {
      type: "site_text_media",
      primary: {
        title: "At home, in the studio, on stage",
        body: "A chest stands where the music happens:\n\n- **At home:** a pipe organ in the living room, at a volume the room allows, because smARTvalve sets the wind of every pipe while you play\n- **In the studio:** driven straight from your DAW and recorded like any acoustic instrument\n- **On stage and in the theatre:** chests move as units and set up fast, and an optional transport lid protects the pipes on the road\n\nAnd when the show moves on, the organ moves with it.",
        media_side: "Image left",
        aspect: "Landscape 4:3",
        image_brief: "L'Explorateur's modules on stage, with dancers and smoke"
      }
    },
    {
      type: "site_facts",
      primary: {
        layout: "Stats",
        title: "Proven on the road",
        intro: "Yves Rechsteiner's concert organ L'Explorateur is built from smARTvalve chests.",
        tone: "Tinted"
      },
      items: [
        { value: "30+", label: "performances since 2023, in churches, museums and theatres" },
        { value: "Under 2 h", label: "from the truck arriving to a playing organ" },
        { value: "20 m³", label: "one van moves the whole organ" }
      ]
    },
    {
      type: "site_text_media",
      primary: {
        title: "The organ class, without the church",
        body: "Teaching the pipe organ usually means borrowing one: an instrument in a church, available when the building is free, fixed where it stands.\n\nA smARTvalve chest puts the organ inside the school:\n\n- **Always there:** students practise when the timetable says so, not when the church is free\n- **It moves:** from classroom to rehearsal room to concert hall\n- **It speaks MIDI:** any keyboard in the building can drive it, and what students write in a DAW can play on pipes\n\nFor music schools, academies and conservatories, the organ becomes a school instrument, as available as the piano in the next room.",
        media_side: "Image right",
        aspect: "Wide 16:9",
        tone: "Tinted",
        image_brief: "A young musician playing smARTvalve from a laptop, beside an organ console"
      }
    },
    {
      type: "site_text_media",
      primary: {
        style: "Showcase",
        title: "Design yours in 3D",
        body: "Choose the ranks and the notes, the chest and its finish, and place every pipe. The configurator shows your organ in 3D, next to a person for scale, with a live price estimate.\n\nSave your configuration as a PDF, or send it to us with your questions. Do you want several modules, or a chest for an existing organ? Say so in your request. We reply personally, and the final price comes in your quote.",
        cta_label: "Open the configurator",
        cta_link: "/configurator",
        media_side: "Image left",
        aspect: "Landscape 4:3",
        image_brief: "A smARTvalve chest in 3D with its pipes in a curved layout, next to a person for scale"
      }
    },
    {
      type: "site_gallery",
      primary: {
        title: "Our modules in the field",
        show_filters: false
      },
      items: [
        { title: "A module on stage", fit: "Fill the frame", image_brief: "One module on a dark stage, beside a microphone" },
        { title: "L'Explorateur with drums and guitar", fit: "Fill the frame", image_brief: "L'Explorateur on stage with a band" },
        { title: "Two modules side by side", fit: "Fill the frame", image_brief: "Two modules on their flight cases, in daylight" },
        { title: "L'Explorateur up close", fit: "Fill the frame", image_brief: "L'Explorateur's modules close up, metal and wooden pipes" },
        { title: "Gamut Inc. with L'Explorateur", fit: "Fill the frame", image_brief: "Artists in front of L'Explorateur in a church" }
      ]
    },
    {
      type: "site_steps",
      primary: {
        title: "From your configuration to your organ"
      },
      items: [
        {
          title: "Configure your chest",
          body: "Start from a standard setup or a blank chest. The 3D view and the price estimate follow every choice you make."
        },
        {
          title: "A proposal, personally",
          body: "Send us your configuration or your questions. We go through it together and confirm everything in a quote."
        },
        {
          title: "Built in Herentals",
          body: "Pipes, chest, valves, electronics and blower: built, voiced and tested as one instrument in our own workshop."
        }
      ]
    },
    {
      type: "site_faq",
      primary: {
        title: "Questions about owning one"
      },
      items: [
        {
          question: "Is it a pipe organ or a digital instrument?",
          answer: "A pipe organ. The blower in the chest makes wind, the wind plays your pipes, and smARTvalve controls that wind at every single pipe. The control is digital; the sound never is."
        },
        {
          question: "Can I add a chest to an existing organ?",
          answer: "Yes. A chest can stand next to a traditional organ or be built into it, and they play together. How closely they work as one depends on the control system of that organ, so we look at it with you first."
        },
        {
          question: "Can it have metal pipes?",
          answer: "Yes, the pipes can be wooden or metal. The configurator shows our wooden ranks. If you want metal pipes, say so in your request and we include them in your quote."
        },
        {
          question: "Isn't a pipe organ too loud for a room?",
          answer: "You decide. smARTvalve sets the wind pressure of every pipe in real time, so the same chest can fill a hall or play at room volume. For a big hall, you can add more modules."
        },
        {
          question: "What do I play it from?",
          answer: "Anything that sends MIDI: a keyboard, an organ console, a sequencer or your DAW. How it responds is a mapping: it can behave like a traditional organ action, follow velocity, or react to any controller you choose."
        },
        {
          question: "Can it go on the road?",
          answer: "Yes, that is what modular means: chests move as units and combine on site. Yves Rechsteiner's L'Explorateur travels this way, playing within two hours of the truck arriving. [Read the case study](/work/yves-rechsteiner)."
        },
        {
          question: "What does it cost?",
          answer: "The configurator shows a live estimate while you design. It is not a binding offer: we confirm the final price in your quote."
        },
        {
          question: "I am an organ builder. Is this page for me?",
          answer: "This page is about owning a chest yourself. If you build organs for others, see [smARTvalve for organ builders](/smartvalve-for-organ-builders): the same system, supplied to your workshop."
        }
      ]
    },
    {
      type: "contact_form",
      primary: {
        eyebrow: "For musicians and institutions",
        title: "Tell us where it will play",
        intro: "A home, a studio, a school, a stage, or next to an existing organ: tell us about the place and the music. We reply personally.",
        recipient: "decap",
        topics: "Proposal for a chest, Chest for an existing organ, Demonstration, Question about a configuration",
        default_topic: "Proposal for a chest",
        show_phone: true,
        show_location: false,
        message_placeholder: "Where the organ will play, the music you have in mind, and your configuration if you saved one…",
        submit_label: "Send request",
        success_title: "Thank you",
        success_body: "Your request is with us. We reply personally.",
        aside_title: "Decap Herentals",
        aside_body: "Langepad 51C, 2200 Herentals, Belgium\n\n+32 14 22 44 94\n\n[info@decap.be](mailto:info@decap.be)\n\nEvery smARTvalve chest is designed, built and voiced in our own workshop."
      }
    }
  ]
};
