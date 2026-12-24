import { formulaBlock } from '../../src/formula-styles.ts'
import { testRenderer } from './test-renderer.ts'

export default testRenderer('formula')
export const styles = formulaBlock.host + formulaBlock.parts
