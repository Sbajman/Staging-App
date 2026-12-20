import { Suspense } from "react";
import Link from "next/link";
import { listHouses } from "@/lib/data";
import { imageUrl, cloudinaryReady } from "@/lib/cloudinary";
import { NewHouseForm } from "@/components/NewHouseForm";
import { SetupNote } from "@/components/SetupNote";

export const metadata = { title: "Houses" };

export default function HousesPage() {
  return (
    <main className="page">
      <h1 className="page-title">Houses</h1>
      <p className="lead">Add a house, then upload its listing photos and sort them by room.</p>
      <NewHouseForm />
      <Suspense fallback={<p className="empty-state">Loading houses…</p>}>
        <HouseList />
      </Suspense>
    </main>
  );
}

async function HouseList() {
  const houses = await listHouses();
  return (
    <>
      {!cloudinaryReady() && <SetupNote />}
      {houses.length === 0 ? (
        <p className="empty-state">No houses yet. Add one above to start uploading photos.</p>
      ) : (
        <ul className="house-list">
          {houses.map((h) => (
            <li key={h.id}>
              <Link href={`/houses/${h.id}`} className="house-row">
                {h.coverPublicId ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="house-thumb" src={imageUrl(h.coverPublicId, 320)} alt="" loading="lazy" />
                ) : (
                  <span className="house-thumb empty">No photos</span>
                )}
                <span>
                  <p className="house-name">{h.name}</p>
                  {h.address && <p className="house-meta">{h.address}</p>}
                </span>
                <span className="house-count">
                  {h.photoCount} {h.photoCount === 1 ? "photo" : "photos"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
