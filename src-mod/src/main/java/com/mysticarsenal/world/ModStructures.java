package com.mysticarsenal.world;

import com.mysticarsenal.MysticArsenal;
import net.minecraft.core.registries.Registries;
import net.minecraft.world.level.levelgen.structure.StructureType;
import net.minecraft.world.level.levelgen.structure.pieces.StructurePieceType;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.RegistryObject;

public final class ModStructures {
    public static final DeferredRegister<StructureType<?>> TYPES = DeferredRegister.create(Registries.STRUCTURE_TYPE, MysticArsenal.MODID);
    public static final DeferredRegister<StructurePieceType> PIECES = DeferredRegister.create(Registries.STRUCTURE_PIECE, MysticArsenal.MODID);

    public static final RegistryObject<StructureType<ShrineStructure>> SHRINE = TYPES.register("shrine", () -> () -> ShrineStructure.CODEC);
    public static final RegistryObject<StructurePieceType> SHRINE_PIECE = PIECES.register("shrine_piece",
            () -> (StructurePieceType.ContextlessType) ShrinePiece::new);

    private ModStructures() {}
}
