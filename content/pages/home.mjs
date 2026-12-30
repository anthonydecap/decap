/**
 * Home page (Prismic page "home").
 * NOT in sync with the live page: never run migrate.mjs on "home". On 2026-12-30 the hero (photo collage with film),
 * the artists, most photos and many tile settings existed only in Prismic; a migrate would wipe them. Change the live
 * document with a targeted edit instead (pattern: scripts/content/remove-bellow-organ.mjs).
 */
export default {
  "type": "page",
  "uid": "home",
  "title": "Decap Herentals",
  "theme": "decap",
  "meta_title": "Dance Organs Built by Musicians | Decap Herentals",
  "meta_description": "Dance organs from Herentals, built by musicians since 1933: dynamics and volume control, orchestrions, self-playing instruments and smARTvalve.",
  "slices": [
    {
      "type": "site_hero",
      "primary": {
        "layout": "Split",
        "eyebrow": "Organ builders since 1895",
        "title": "Dance organs, built by musicians in Herentals",
        "intro": "We are musicians first. We learned to work wood so we could build organs, and for 90 years we have made the dance organ play with more feeling: dynamics, volume control, expression. Today our organs and self-playing instruments play in living rooms, cafés, dance halls and on stage.",
        "primary_cta_label": "Discover our organs",
        "primary_cta_link": "/organs",
        "secondary_cta_label": "Self-playing instruments",
        "secondary_cta_link": "/instruments",
        "image_brief": "Tony Decap in the Herentals workshop next to a finished organ façade, portrait 4:5"
      }
    },
    {
      "type": "site_tiles",
      "primary": {},
      "items": [
        {
          "size": "Full",
          "style": "Dark",
          "eyebrow": "Organs",
          "title": "Dance organs, built to order.",
          "tagline": "Organs made to dance to, from our Herentals workshop. Modular or fully bespoke.",
          "primary_label": "Learn more",
          "primary_link": "/organs",
          "image_fit": "Cover",
          "image_position": "Bottom",
          "overlay": "Strong",
          "image_brief": "A finished Decap dance organ on stage, wide shot"
        },
        {
          "size": "Half",
          "style": "Light",
          "eyebrow": "Self-playing instruments",
          "title": "An accordion that plays itself.",
          "tagline": "Accordion, pipes, drums and xylophones, played by MIDI.",
          "primary_label": "Learn more",
          "primary_link": "/instruments",
          "secondary_label": "Accordion Pedestal",
          "secondary_link": "/accordion",
          "image_fit": "Cover",
          "image_position": "Center",
          "overlay": "Strong",
          "image_brief": "Accordion Pedestal on stage"
        },
        {
          "size": "Half",
          "style": "Dark",
          "eyebrow": "Organ pipes",
          "title": "Any wooden pipe. Made to measure.",
          "tagline": "Milled on our own CNC, in our scales or yours.",
          "primary_label": "Learn more",
          "primary_link": "/organ-pipes",
          "secondary_label": "Order pipes",
          "secondary_link": "/organ-pipes#contact-form",
          "image_fit": "Cover",
          "image_position": "Bottom",
          "overlay": "Strong",
          "image_brief": "New wooden pipe parts from the CNC"
        },
        {
          "size": "Full",
          "style": "SmartValve",
          "eyebrow": "smARTvalve",
          "title": "Every pipe. Its own voice.",
          "tagline": "A processor in every valve. Wind, dynamics and stops, controlled per pipe.",
          "primary_label": "Discover",
          "primary_link": "/smartvalve",
          "secondary_label": "For organ builders",
          "secondary_link": "/smartvalve-for-organ-builders",
          "show_buttons": true,
          "image_fit": "Cover",
          "image_position": "Center",
          "overlay": "Strong",
          "image_brief": "smARTvalves mounted in their wind chest"
        },
        {
          "size": "Half",
          "style": "Light",
          "eyebrow": "Modular pipe organ",
          "title": "A pipe organ of your own.",
          "tagline": "The wind synthesizer for home, studio, stage and school.",
          "primary_label": "Learn more",
          "primary_link": "/modular-pipe-organ",
          "image_fit": "Contain",
          "image_position": "Bottom",
          "image_size": "70%",
          "overlay": "None",
          "image_brief": "The modular pipe organ as a cut-out: wooden pipes on a chest in a flight case"
        },
        {
          "size": "Half",
          "style": "Dark",
          "eyebrow": "Configurator",
          "title": "Design your organ in 3D.",
          "tagline": "Pipes, layout and finish, with a live price estimate.",
          "primary_label": "Open the configurator",
          "primary_link": "/configurator",
          "image_fit": "Contain",
          "image_position": "Bottom",
          "image_size": "70%",
          "overlay": "None",
          "image_brief": "A chest in the 3D view of the configurator, with a person for scale"
        },
        {
          "size": "Full",
          "style": "Light",
          "eyebrow": "Brass Core",
          "title": "A trumpet, played by sound.",
          "tagline": "A voice-coil embouchure for trumpet and trombone. No changes to the instrument.",
          "note": "€ 2,599 · ships from stock",
          "primary_label": "Learn more",
          "primary_link": "/brass-core",
          "secondary_label": "Order",
          "secondary_link": "/brass-core#contact-form",
          "image_fit": "Contain",
          "image_position": "Bottom",
          "image_size": "100%",
          "overlay": "None",
          "image_brief": "Brass Core on a trombone, dark background"
        },
        {
          "size": "Half",
          "style": "Atelier",
          "eyebrow": "Restoration",
          "title": "Historic organs, restored by hand.",
          "tagline": "Restoration and MIDI installation, on the same site in Herentals.",
          "image_fit": "Cover",
          "image_position": "Center",
          "overlay": "Strong",
          "image_brief": "Organ restoration in progress in the workshop"
        },
        {
          "size": "Half",
          "style": "Light",
          "eyebrow": "Software",
          "title": "One player for the whole ensemble.",
          "tagline": "Virtual Orchestrion and MIDIMapper, in the Decap shop.",
          "primary_label": "Learn more",
          "primary_link": "/software",
          "secondary_label": "Visit the shop",
          "secondary_link": "/shop",
          "image_fit": "Contain",
          "image_position": "Bottom",
          "image_size": "85%",
          "overlay": "None",
          "image_brief": "Virtual Orchestrion on two screens"
        }
      ]
    },
    {
      "type": "site_carousel",
      "primary": {
        "eyebrow": "Where they play",
        "title": "In living rooms, bars and dance halls",
        "intro": "Most Decap organs and instruments belong to private owners. They play at home, in a café or bar, in a dance hall, all over the world."
      },
      "items": [
        {
          "eyebrow": "At home",
          "title": "A self-playing accordion in the living room.",
          "image_position": "Center",
          "link": "/accordion",
          "image_brief": "Accordion Pedestal in a living room at a customer's home, warm evening light, 4:3"
        },
        {
          "eyebrow": "Bars and cafés",
          "title": "Plays all evening, on its own.",
          "image_position": "Center",
          "link": "/organs",
          "image_brief": "Decap organ in a café or bar with guests, 4:3"
        },
        {
          "eyebrow": "Dance halls and events",
          "title": "Sized for the room, from café to festival.",
          "image_position": "Center",
          "link": "/organs",
          "image_brief": "Dance organ in a dance hall during an evening, 4:3"
        },
        {
          "eyebrow": "Museums and stages",
          "title": "On tour and on display.",
          "image_position": "Center",
          "link": "/work",
          "image_brief": "Decap orchestrion in a museum or on a stage, 4:3"
        }
      ]
    },
    {
      "type": "site_text_media",
      "primary": {
        "eyebrow": "Musicians first",
        "title": "Organs that play with feeling",
        "body": "A traditional organ hits every drum with the same force, and every pipe is simply on or off. On a Decap organ the drumstick hits hard or soft, the wind pressure changes per wind chest, ranks play vibrato and the whole organ is volume-controllable. smARTvalve takes this down to every single pipe.\n\nThat is why a Decap organ fits a living room as well as a theatre stage or a DJ set. With traditional mechanical technology it would not be possible.",
        "media_side": "Image right",
        "aspect": "Landscape 4:3",
        "cta_label": "Why a Decap plays differently",
        "cta_link": "/organs",
        "image_brief": "Close-up of the drum kit in the front of a Decap organ mid-hit, stick in motion, warm stage light, 4:3",
        "tone": "Tinted"
      }
    },
    {
      "type": "home_artists",
      "copyItemsFrom": {
        "type": "page",
        "uid": "home"
      },
      "primary": {
        "title": "Also played on stage",
        "description": "Our organs and instruments mostly play in homes, bars and dance halls. These artists take them on stage."
      },
      "items": [
        {
          "artist_name": "Pat Metheny"
        },
        {
          "artist_name": "Walter Hus"
        },
        {
          "artist_name": "Circus Ronaldo"
        }
      ]
    },
    {
      "type": "site_timeline",
      "primary": {
        "eyebrow": "Since 1895",
        "title": "Every generation reinvented the organ",
        "intro": "Aloïs Decap started with a handful of rented organs. His son Frans founded Decap Herentals. François took it digital, Tony brought MIDI and smARTvalve. [Read the full story](/about)."
      },
      "items": [
        {
          "year": "1895",
          "title": "Aloïs Decap starts in organs",
          "body": "He rents out and deals in small organs around Antwerp, delivered by dog cart."
        },
        {
          "year": "1933",
          "title": "Frans Decap founds Decap Herentals",
          "body": "The same year, the first self-playing accordions appear on Decap organs.",
          "highlight": true
        },
        {
          "year": "1977",
          "title": "The first digital dance organ",
          "body": "François replaces pipes with digital sound, so cafés and dance halls with smaller budgets can have an organ."
        },
        {
          "year": "2000",
          "title": "The first to bring MIDI to the organ",
          "body": "Tony Decap puts a whole music library on one card, instead of racks of cardboard books. Today almost every old organ is converted to MIDI."
        },
        {
          "year": "2016",
          "title": "Pipes from our own CNC",
          "body": "We mill organ pipes on 5-axis CNC with PipeCreator, software we wrote ourselves."
        },
        {
          "year": "2025",
          "title": "The first wind synthesizer",
          "body": "smARTvalve in a transportable church organ: every pipe controlled on its own.",
          "highlight": true
        }
      ]
    },
    {
      "type": "site_cta",
      "primary": {
        "eyebrow": "Planning an organ?",
        "title": "Tell us where it will play",
        "body": "Tell us where the organ will play and what music you love. We reply with questions and a first idea, without obligation.",
        "primary_cta_label": "Contact the workshop",
        "primary_cta_link": "/contact",
        "tone": "Dark band"
      }
    }
  ]
};
