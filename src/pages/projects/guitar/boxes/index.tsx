import Layout from "../../../../components/Layout";
import GuitarAppRoute from "../../../../projects/guitar/components/GuitarAppRoute";

const BoxesIndexPage = () => (
	<Layout title="Guitar Box Shapes | Bagpyp">
		<GuitarAppRoute section="boxes" boxFamily="pentatonic" />
	</Layout>
);

export default BoxesIndexPage;
