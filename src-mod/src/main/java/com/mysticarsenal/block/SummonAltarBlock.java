package com.mysticarsenal.block;

import com.mysticarsenal.Element;
import com.mysticarsenal.ModEntities;
import net.minecraft.ChatFormatting;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LightningBolt;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.MobSpawnType;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.BooleanProperty;
import net.minecraft.world.level.block.state.properties.EnumProperty;
import net.minecraft.world.phys.BlockHitResult;

/**
 * Te dan trieu hoi: khi ca 4 be an ky quanh do khop dap an, chuot phai de danh thuc boss (1 lan).
 * Neu chua dung, te dan cho biet co bao nhieu be da dung.
 */
public class SummonAltarBlock extends Block {
    public static final EnumProperty<Element> ELEMENT = EnumProperty.create("element", Element.class);
    public static final BooleanProperty USED = BooleanProperty.create("used");

    public SummonAltarBlock(Properties props) {
        super(props);
        this.registerDefaultState(this.stateDefinition.any().setValue(ELEMENT, Element.FIRE).setValue(USED, false));
    }

    @Override
    protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
        builder.add(ELEMENT, USED);
    }

    @Override
    @SuppressWarnings("deprecation")
    public InteractionResult use(BlockState state, Level level, BlockPos pos, Player player, InteractionHand hand, BlockHitResult hit) {
        if (level.isClientSide) return InteractionResult.SUCCESS;
        ServerLevel server = (ServerLevel) level;
        if (state.getValue(USED)) {
            player.displayClientMessage(Component.translatable("msg.mysticarsenal.altar_used").withStyle(ChatFormatting.GRAY), true);
            return InteractionResult.CONSUME;
        }
        int total = 0, correct = 0;
        for (BlockPos p : BlockPos.betweenClosed(pos.offset(-6, -1, -6), pos.offset(6, 1, 6))) {
            BlockState s = level.getBlockState(p);
            if (s.getBlock() instanceof RunePedestalBlock) {
                total++;
                if (RunePedestalBlock.solved(s)) correct++;
            }
        }
        if (total < 4 || correct < total) {
            player.displayClientMessage(Component.translatable("msg.mysticarsenal.altar_wrong", correct, Math.max(total, 4))
                    .withStyle(ChatFormatting.RED), true);
            level.playSound(null, pos, SoundEvents.RESPAWN_ANCHOR_DEPLETE.get(), SoundSource.BLOCKS, 1.0F, 1.2F);
            return InteractionResult.CONSUME;
        }
        Element element = state.getValue(ELEMENT);
        EntityType<? extends Mob> type = switch (element) {
            case FIRE -> ModEntities.FIRE_BOSS.get();
            case FROST -> ModEntities.ICE_BOSS.get();
            case NATURE -> ModEntities.NATURE_BOSS.get();
        };
        Mob boss = type.create(server);
        if (boss == null) return InteractionResult.FAIL;
        level.setBlock(pos, state.setValue(USED, true), 3);
        boss.moveTo(pos.getX() + 0.5, pos.getY() + 1.5, pos.getZ() + 0.5, player.getYRot() + 180, 0);
        boss.finalizeSpawn(server, server.getCurrentDifficultyAt(pos), MobSpawnType.EVENT, null, null);
        boss.setTarget(player);
        server.addFreshEntity(boss);
        LightningBolt bolt = EntityType.LIGHTNING_BOLT.create(server);
        if (bolt != null) {
            bolt.moveTo(pos.getX() + 0.5, pos.getY() + 1, pos.getZ() + 0.5);
            bolt.setVisualOnly(true);
            server.addFreshEntity(bolt);
        }
        server.sendParticles(ParticleTypes.EXPLOSION_EMITTER, pos.getX() + 0.5, pos.getY() + 2, pos.getZ() + 0.5, 1, 0, 0, 0, 0);
        server.playSound(null, pos, SoundEvents.WITHER_SPAWN, SoundSource.HOSTILE, 1.5F, 0.8F);
        for (Player p : server.getEntitiesOfClass(Player.class, player.getBoundingBox().inflate(48))) {
            p.displayClientMessage(Component.translatable("msg.mysticarsenal.boss_awake." + element.getSerializedName())
                    .withStyle(element.color(), ChatFormatting.BOLD), false);
        }
        return InteractionResult.CONSUME;
    }
}
