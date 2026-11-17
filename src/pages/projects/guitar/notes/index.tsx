import Layout from "../../../../components/Layout";
import GuitarAppRoute from "../../../../projects/guitar/components/GuitarAppRoute";

const NotesIndexPage = () => (
	<Layout title="Guitar Notes | Bagpyp">
		<GuitarAppRoute section="notes" boxFamily="pentatonic" />
	</Layout>
);

export default NotesIndexPage;
