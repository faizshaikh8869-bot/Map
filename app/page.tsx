import { PetrolPumpFinder } from "../Components/PetrolPumpFinder";

export default function Home() {
  return (
    <PetrolPumpFinder
      apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}
    />
  );
}
