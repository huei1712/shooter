package com.mysticarsenal.block;

import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.IntegerProperty;

/** Bia khac an ky tren tuong: goi y dap an cau do. */
public class RuneTabletBlock extends Block {
    public static final IntegerProperty SYMBOL = RunePedestalBlock.SYMBOL;

    public RuneTabletBlock(Properties props) {
        super(props);
        this.registerDefaultState(this.stateDefinition.any().setValue(SYMBOL, 0));
    }

    @Override
    protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
        builder.add(SYMBOL);
    }
}
