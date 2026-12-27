/* eslint-disable @typescript-eslint/no-explicit-any */
import { type FC } from "react";
import { PrismicNextLink, PrismicNextImage } from "@prismicio/next";
import { PrismicRichText, type JSXMapSerializer } from "@prismicio/react";
import { Container } from "@/components/Container";
import { FadeIn } from "@/components/FadeIn";
import { MediaPlaceholder } from "@/components/MediaSlot";
import { isFilled } from "@prismicio/client";
import { ShowcaseBlock, ShowcaseHeader } from "@/components/Showcase";
import { ArtistsReel } from "./ArtistsReel";

const components: JSXMapSerializer = {
  hyperlink: ({ node, children }) => (
    <PrismicNextLink field={node.data}>{children}</PrismicNextLink>
  ),
};

interface HomeArtistsProps {
  slice: {
    primary: {
      title?: string;
      description?: any;
      style?: string;
    };
    items: any[];
  };
}

const HomeArtists: FC<HomeArtistsProps> = ({ slice }) => {
  const { title, description } = slice.primary;
  const artists = slice.items || [];

  if (artists.length === 0) {
    return null;
  }

  const reelItems = [...artists, ...artists];

  if (
    slice.primary.style ===
    "Showcase" /* not isShowcase(): that lives in a client module */
  ) {
    // Showcase (home page): a dark rounded block, centered header, bigger portraits in the reel.
    return (
      <ShowcaseBlock tone="dark" className="!px-0">
        <ShowcaseHeader
          title={title}
          intro={description}
          className="px-6 sm:px-12"
        />
        <ArtistsReel
          label={title}
          className="mt-14 [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)] motion-reduce:px-6 sm:motion-reduce:px-12"
          buttonRowClassName="px-6 sm:px-12"
        >
            {reelItems.map((artist: any, index: number) => (
              <article
                key={`${artist.artist_name || "artist"}-${index}`}
                aria-hidden={index >= artists.length || undefined}
                className={`w-[240px] shrink-0 motion-reduce:snap-start lg:w-[280px] ${index >= artists.length ? "motion-reduce:hidden" : ""}`}
              >
                <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-neutral-900">
                  {isFilled.image(artist.artist_portrait) ? (
                    <PrismicNextImage
                      field={artist.artist_portrait}
                      className="h-full w-full object-cover"
                      fallbackAlt=""
                    />
                  ) : (
                    <MediaPlaceholder
                      tone="dark"
                      brief={`Portrait of ${artist.artist_name || "the artist"}, ideally with the Decap instrument, 4:5`}
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-5 text-left">
                    {artist.artist_name && (
                      <h3 className="site-heading text-xl text-white">
                        {artist.artist_name}
                      </h3>
                    )}
                    {artist.artist_role && (
                      <p className="mt-0.5 text-sm text-white/70">
                        {artist.artist_role}
                      </p>
                    )}
                  </div>
                </div>
              </article>
            ))}
        </ArtistsReel>
      </ShowcaseBlock>
    );
  }

  return (
    <Container className="mt-8 sm:mt-12 lg:mt-16">
      <FadeIn className="-mx-6 rounded-4xl bg-neutral-950 px-6 py-20 sm:mx-0 sm:py-32 md:px-12">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-2xl">
            {title ? (
              <h2 className="font-display text-3xl font-medium text-white sm:text-4xl">
                {title}
              </h2>
            ) : null}
            {description ? (
              <div className="mt-6 text-base text-neutral-300">
                <PrismicRichText field={description} components={components} />
              </div>
            ) : null}
          </div>

          <ArtistsReel
            label={title}
            className="mt-16 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]"
          >
              {reelItems.map((artist: any, index: number) => (
                <article
                  key={`${artist.artist_name || "artist"}-${index}`}
                  aria-hidden={index >= artists.length || undefined}
                  className={`w-[220px] shrink-0 motion-reduce:snap-start lg:w-[240px] ${index >= artists.length ? "motion-reduce:hidden" : ""}`}
                >
                  <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-neutral-800">
                    {isFilled.image(artist.artist_portrait) ? (
                      <>
                        <PrismicNextImage
                          field={artist.artist_portrait}
                          className="h-full w-full object-cover"
                          fallbackAlt=""
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                      </>
                    ) : (
                      <MediaPlaceholder
                        tone="dark"
                        brief={`Portrait of ${artist.artist_name || "the artist"}, ideally with the Decap instrument, 4:5`}
                      />
                    )}
                  </div>

                  <div className="mt-4 text-center">
                    {artist.artist_name ? (
                      <h3 className="font-display text-lg font-medium text-white">
                        {artist.artist_name}
                      </h3>
                    ) : null}
                    {artist.artist_role ? (
                      <p className="mt-1 text-sm text-neutral-400">
                        {artist.artist_role}
                      </p>
                    ) : null}
                  </div>
                </article>
              ))}
          </ArtistsReel>
        </div>
      </FadeIn>
    </Container>
  );
};

export default HomeArtists;
