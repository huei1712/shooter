package com.mysticarsenal.block;

import com.mysticarsenal.ModBlocks;
import com.mysticarsenal.ModSounds;
import net.minecraft.ChatFormatting;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.network.chat.Component;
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
import net.minecraft.world.level.block.state.properties.BooleanProperty;
import net.minecraft.world.phys.BlockHitResult;

/** An phong an giau trong me cung. Kich hoat du 3 an thi cong phong an truoc sanh boss mo ra. */
public class SealRuneBlock extends Block {
    public static final BooleanProperty LIT = BooleanProperty.create("lit");

    public SealRuneBlock(Properties props) {
        super(props);
        this.registerDefaultState(this.stateDefinition.any().setValue(LIT, false));
    }

    @Override
    protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
        builder.add(LIT);
    }

    @Override
    @SuppressWarnings("deprecation")
    public InteractionResult use(BlockState state, Level level, BlockPos pos, Player player, InteractionHand hand, BlockHitResult hit) {
        if (level.isClientSide) return InteractionResult.SUCCESS;
        if (state.getValue(LIT)) return InteractionResult.CONSUME;
        ServerLevel server = (ServerLevel) level;
        level.setBlock(pos, state.setValue(LIT, true), 3);
        server.sendParticles(ParticleTypes.END_ROD, pos.getX() + 0.5, pos.getY() + 1.2, pos.getZ() + 0.5, 30, 0.3, 0.6, 0.3, 0.05);
        server.playSound(null, pos, SoundEvents.BEACON_ACTIVATE, SoundSource.BLOCKS, 1.0F, 1.4F);
        int total = 0, lit = 0;
        for (BlockPos p : BlockPos.betweenClosed(pos.offset(-34, -3, -26), pos.offset(34, 3, 26))) {
            BlockState s = level.getBlockState(p);
            if (s.is(ModBlocks.SEAL_RUNE.get())) {
                total++;
                if (s.getValue(LIT)) lit++;
            }
        }
        if (lit < total) {
            player.displayClientMessage(Component.translatable("msg.mysticarsenal.seal_progress", lit, total).withStyle(ChatFormatting.LIGHT_PURPLE), true);
            return InteractionResult.CONSUME;
        }
        int opened = 0;
        for (BlockPos p : BlockPos.betweenClosed(pos.offset(-40, -4, -40), pos.offset(40, 12, 40))) {
            if (level.getBlockState(p).is(ModBlocks.SEAL_GATE.get())) {
                level.setBlock(p, net.minecraft.world.level.block.Blocks.AIR.defaultBlockState(), 3);
                if (opened++ % 3 == 0) server.sendParticles(ParticleTypes.REVERSE_PORTAL, p.getX() + 0.5, p.getY() + 0.5, p.getZ() + 0.5, 10, 0.4, 0.4, 0.4, 0.1);
            }
        }
        for (Player p : server.getEntitiesOfClass(Player.class, player.getBoundingBox().inflate(64))) {
            p.displayClientMessage(Component.translatable("msg.mysticarsenal.seal_open").withStyle(ChatFormatting.LIGHT_PURPLE, ChatFormatting.BOLD), false);
            server.playSound(null, p.blockPosition(), ModSounds.SEAL_OPEN.get(), SoundSource.BLOCKS, 1.0F, 1.0F);
        }
        return InteractionResult.CONSUME;
    }
}
