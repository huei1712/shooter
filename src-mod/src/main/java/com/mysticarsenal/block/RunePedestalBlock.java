package com.mysticarsenal.block;

import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.IntegerProperty;
import net.minecraft.world.phys.BlockHitResult;

/**
 * Be an ky: chuot phai de xoay giua 4 ky hieu (Mat Troi, Mat Trang, Ngoi Sao, Con Mat).
 * TARGET (an) la ky hieu dung, duoc dat luc sinh den; buc tranh tren tuong cho biet dap an.
 */
public class RunePedestalBlock extends Block {
    public static final IntegerProperty SYMBOL = IntegerProperty.create("symbol", 0, 3);
    public static final IntegerProperty TARGET = IntegerProperty.create("target", 0, 3);

    public RunePedestalBlock(Properties props) {
        super(props);
        this.registerDefaultState(this.stateDefinition.any().setValue(SYMBOL, 0).setValue(TARGET, 0));
    }

    @Override
    protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
        builder.add(SYMBOL, TARGET);
    }

    public static boolean solved(BlockState state) {
        return state.getValue(SYMBOL).equals(state.getValue(TARGET));
    }

    @Override
    @SuppressWarnings("deprecation")
    public InteractionResult use(BlockState state, Level level, BlockPos pos, Player player, InteractionHand hand, BlockHitResult hit) {
        if (!level.isClientSide) {
            BlockState next = state.setValue(SYMBOL, (state.getValue(SYMBOL) + 1) % 4);
            level.setBlock(pos, next, 3);
            level.playSound(null, pos, SoundEvents.STONE_BUTTON_CLICK_ON, SoundSource.BLOCKS, 1.0F, 0.6F + 0.2F * next.getValue(SYMBOL));
            level.playSound(null, pos, SoundEvents.AMETHYST_BLOCK_CHIME, SoundSource.BLOCKS, 0.6F, 0.8F + 0.2F * next.getValue(SYMBOL));
            ((ServerLevel) level).sendParticles(ParticleTypes.ENCHANT, pos.getX() + 0.5, pos.getY() + 1.2, pos.getZ() + 0.5, 12, 0.3, 0.2, 0.3, 0.3);
        }
        return InteractionResult.sidedSuccess(level.isClientSide);
    }
}
