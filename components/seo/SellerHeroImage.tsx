import Image from "next/image";

export default function SellerHeroImage({
  alt,
  preload = false,
}: {
  alt: string;
  preload?: boolean;
}) {
  return (
    <div className="seller-hero-image">
      <Image
        src="/brand/home.webp"
        alt={alt}
        fill
        sizes="(max-width: 850px) 92vw, 420px"
        quality={60}
        preload={preload || undefined}
        loading={preload ? undefined : "lazy"}
        style={{ objectFit: "cover" }}
      />
    </div>
  );
}
