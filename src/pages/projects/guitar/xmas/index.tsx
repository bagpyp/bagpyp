import Layout from "../../../../components/Layout";
import GuitarAppRoute from "../../../../projects/guitar/components/GuitarAppRoute";

export default function XmasPage() {
	return (
		<Layout
			title="Xmas Guitar Songbook | Bagpyp"
			description="Christmas singalong chord charts and carol lyrics for guitar. Pick a song by key and transpose it for your singers."
		>
			<GuitarAppRoute section="xmas" boxFamily="pentatonic" />
		</Layout>
	);
}
